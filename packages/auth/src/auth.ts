import { passkey } from "@better-auth/passkey"
import { type Db, recordSignIn, schema } from "@eve-super-agent/db"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { emailOTP, organization } from "better-auth/plugins"
import { and, asc, eq, gt, inArray } from "drizzle-orm"

import {
  DISPLAY_NAME_MAX_LENGTH,
  isSafeDisplayName,
  isSafeWorkspaceName,
  isTimeZone,
  WORKSPACE_NAME_MAX_LENGTH,
} from "./display-name.ts"
import {
  accessCodeEmail,
  localeOfRequest,
  type SendAuthEmail,
  welcomeEmail,
  workspaceInviteEmail,
} from "./emails.ts"
import { textSignIn } from "./text-sign-in.ts"

export type CreateAuthOptions = {
  /** The application database (DATABASE_URL). The auth tables have no row-level security: see db/schema/auth.ts. */
  db: Db
  secret: string
  /**
   * The app's public URL; when undefined Better Auth infers it from the request. Its hostname is the passkeys'
   * relying party (rpID): a passkey made on localhost works on localhost only, one made on the real domain there only.
   */
  baseURL?: string | undefined
  sendEmail: SendAuthEmail
  /**
   * Better Auth's rate limiter, kept in the database (table rate_limit) so every Vercel instance shares one count.
   * Undefined: on in production only (Better Auth's default); tests turn it on to prove the limit holds.
   */
  rateLimit?: boolean | undefined
  /**
   * Who may open a new account. `open` (default): anyone, as the sign-up page of the wireframes. `invite`: only an
   * address in `rootAdmins` or one with a pending workspace invitation. People who already have an account are never
   * asked. Read on each call, so SIGNUP_MODE can change without a restart.
   */
  signupMode?: (() => "open" | "invite") | undefined
  /** Addresses (lower case) always admitted in `invite` mode: ADMIN_EMAILS. */
  rootAdmins?: (() => readonly string[]) | undefined
  /**
   * Seconds before the same address may be sent another code, on top of the per-IP limit: the IP header can be absent or
   * shared (one office, one proxy), and every code is an email against the Resend quota, so an address is also limited
   * by itself. Default 30; tests set 0.
   */
  codeCooldownSeconds?: number | undefined
}

/** The error code of a sign-up that is not allowed: the screens show "Eve is by invitation only". */
export const INVITE_ONLY = "INVITE_ONLY"

/** How long a code works, in seconds. The email says so (Email.code.validity). */
export const CODE_TTL_SECONDS = 10 * 60

/** How long a workspace invitation works, in days. The email says so (Email.invite.validity). */
export const INVITATION_DAYS = 7

/** The email-code endpoints that can end in a new account (or send a code to a stranger): checked for a new address. */
const CODE_PATHS = new Set([
  "/email-otp/send-verification-otp",
  "/sign-in/email-otp",
  "/email-otp/verify-email",
])

const INVALID_WORKSPACE_NAME = {
  code: "INVALID_WORKSPACE_NAME",
  message: `A workspace name holds letters, digits, spaces and . & _ - ' marks, up to ${WORKSPACE_NAME_MAX_LENGTH} characters, and no web address.`,
}

const INVALID_TIMEZONE = {
  code: "INVALID_TIMEZONE",
  message: "A time zone is an IANA name such as Europe/Rome.",
}

const INVALID_NAME = {
  code: "INVALID_NAME",
  message: `A name holds letters, spaces, apostrophes, hyphens and dots, up to ${DISPLAY_NAME_MAX_LENGTH} characters, and no web address.`,
}

/**
 * Better Auth for Eve, with no passwords. A passkey (Face ID, Touch ID, a security key) is the main way in; a six-digit
 * code by email is the other one, and the only one for a new account: the first code creates the account (with the name
 * typed on the sign-up page) and proves the address in the same step.
 *
 * The tenant is the organization (a "workspace"): the session carries the active one, chosen at sign-in as the person's
 * oldest membership. A code request answers the same for every address, known or new, so the page says nothing about
 * who has an account. Codes are stored hashed, work once, for ten minutes and three tries; the endpoints have Better
 * Auth's strict rate limit.
 */
export function createAuth({
  db,
  secret,
  baseURL,
  sendEmail,
  rateLimit,
  signupMode = () => "open",
  rootAdmins = () => [],
  codeCooldownSeconds = 30,
}: CreateAuthOptions) {
  const findUserByEmail = async (email: unknown) => {
    if (typeof email !== "string" || !email.trim()) return undefined
    const [row] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, email.trim().toLowerCase()))
    return row
  }

  /** An address may open an account when sign-up is open, it is a root admin's, or it holds a pending invitation. */
  const mayJoin = async (email: unknown) => {
    if (signupMode() === "open") return true
    if (typeof email !== "string" || !email.trim()) return false
    const address = email.trim().toLowerCase()
    if (rootAdmins().includes(address)) return true
    const [pending] = await db
      .select({ id: schema.invitation.id })
      .from(schema.invitation)
      .where(
        and(
          eq(schema.invitation.email, address),
          eq(schema.invitation.status, "pending"),
          gt(schema.invitation.expiresAt, new Date())
        )
      )
      .limit(1)
    return Boolean(pending)
  }

  const inviteOnly = () =>
    APIError.from("FORBIDDEN", {
      code: INVITE_ONLY,
      message:
        "Eve is by invitation only. Ask for an invitation, or use the one you were sent.",
    })

  /** Whether a sign-in code for this address was already stored in the last `codeCooldownSeconds`. */
  const askedRecently = async (email: unknown) => {
    if (codeCooldownSeconds <= 0 || typeof email !== "string") return false
    const [row] = await db
      .select({ id: schema.verification.id })
      .from(schema.verification)
      .where(
        and(
          inArray(
            schema.verification.identifier,
            (["sign-in", "email-verification", "forget-password"] as const).map(
              (type) => `${type}-otp-${email.trim().toLowerCase()}`
            )
          ),
          gt(
            schema.verification.createdAt,
            new Date(Date.now() - codeCooldownSeconds * 1000)
          )
        )
      )
      .limit(1)
    return Boolean(row)
  }

  const beforeHook = createAuthMiddleware(async (ctx) => {
    const body = (ctx.body ?? {}) as {
      name?: unknown
      email?: unknown
      timezone?: unknown
    }

    // A workspace name is printed in the invitation emails: a plain name only.
    if (
      ctx.path === "/organization/create" ||
      ctx.path === "/organization/update"
    ) {
      const data =
        (ctx.path === "/organization/update"
          ? (ctx.body as { data?: { name?: unknown } })?.data
          : body) ?? {}
      if (
        data.name !== undefined &&
        (typeof data.name !== "string" || !isSafeWorkspaceName(data.name))
      ) {
        throw APIError.from("BAD_REQUEST", INVALID_WORKSPACE_NAME)
      }
    }

    // The name typed at sign-up is printed in the greeting of the code email: a plain name only.
    if (ctx.path === "/sign-in/email-otp" || ctx.path === "/update-user") {
      if (
        body.name !== undefined &&
        (typeof body.name !== "string" || !isSafeDisplayName(body.name))
      ) {
        throw APIError.from("BAD_REQUEST", INVALID_NAME)
      }
    }

    // The profile's time zone (G1): an IANA name or nothing.
    if (
      (ctx.path === "/update-user" || ctx.path === "/sign-in/email-otp") &&
      body.timezone !== undefined &&
      body.timezone !== null &&
      !isTimeZone(body.timezone)
    ) {
      throw APIError.from("BAD_REQUEST", INVALID_TIMEZONE)
    }

    // Someone who has an account is never asked; a new address needs to be admitted. The page says so before a code is
    // sent, instead of mailing one that cannot be used.
    if (
      CODE_PATHS.has(ctx.path) &&
      !(await findUserByEmail(body.email)) &&
      !(await mayJoin(body.email))
    ) {
      throw inviteOnly()
    }

    if (
      ctx.path === "/email-otp/send-verification-otp" &&
      (await askedRecently(body.email))
    ) {
      throw APIError.from("TOO_MANY_REQUESTS", {
        code: "CODE_ALREADY_SENT",
        message:
          "A code was just sent to this address. Wait a moment before asking for another.",
      })
    }
  })

  return betterAuth({
    appName: "Eve",
    secret,
    baseURL,
    // A flow that ends in a redirect (an expired link, a sign-in started in another browser) lands on the app's own
    // page (A6), which says what happened in the person's language; next-intl adds the locale to the path.
    onAPIError: { errorURL: "/auth/error" },
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        passkey: schema.passkey,
        rateLimit: schema.rateLimit,
        organization: schema.organization,
        member: schema.member,
        invitation: schema.invitation,
      },
    }),
    // One count for all instances: in memory, each Vercel instance would count on its own and the code-by-email
    // endpoints (spam, Resend quota) would be barely limited. The special rules (sign-in, codes: 3 per 10 s) stay.
    rateLimit: {
      enabled: rateLimit,
      storage: "database",
      modelName: "rateLimit",
    },
    // The client's address on Vercel: x-vercel-forwarded-for is set by Vercel's edge and cannot be forged from outside.
    // x-forwarded-for is not trusted: behind no proxy any caller could write it and dodge the limit (the per-address
    // cooldown above still holds).
    advanced: { ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for"] } },
    emailAndPassword: { enabled: false },
    // The profile's time zone (G1): what schedules and dates are shown in. Optional; empty means the browser's own.
    user: {
      additionalFields: {
        timezone: { type: "string", required: false, input: true },
      },
    },
    hooks: { before: beforeHook },
    databaseHooks: {
      // Whatever the route, no account is made for an address that is not admitted.
      user: {
        create: {
          async before(newUser) {
            if (!(await mayJoin(newUser.email))) throw inviteOnly()
          },
          // The welcome goes once, when the account is made. A failed send never undoes the sign-up.
          async after(user, ctx) {
            try {
              // The configured URL first: a request's own Host header is the caller's to choose.
              const origin = new URL(baseURL ?? ctx?.context.baseURL ?? "")
                .origin
              await sendEmail(
                await welcomeEmail(
                  { email: user.email, name: user.name },
                  origin,
                  localeOfRequest(ctx?.request?.headers ?? ctx?.headers)
                )
              )
            } catch (error) {
              console.error(
                "[auth] welcome email not sent",
                error instanceof Error ? error.message : error
              )
            }
          },
        },
      },
      session: {
        create: {
          // The session starts in the person's oldest workspace, if they have one.
          async before(session) {
            const [first] = await db
              .select({ organizationId: schema.member.organizationId })
              .from(schema.member)
              .where(eq(schema.member.userId, session.userId))
              .orderBy(asc(schema.member.createdAt))
              .limit(1)
            return {
              data: {
                ...session,
                activeOrganizationId: first?.organizationId ?? null,
              },
            }
          },
          // Each workspace's audit trail (H5) shows the sign-in. A failure to write it never blocks the sign-in.
          async after(session) {
            try {
              await recordSignIn(db, session.userId)
            } catch (error) {
              console.error(
                "Could not record the sign-in in the audit trail:",
                error instanceof Error ? error.message : error
              )
            }
          },
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: CODE_TTL_SECONDS,
        allowedAttempts: 3,
        storeOTP: "hashed",
        async sendVerificationOTP({ email, otp }, ctx) {
          const known =
            await ctx?.context.internalAdapter.findUserByEmail(email)
          await sendEmail(
            await accessCodeEmail(
              { email, name: known?.user.name },
              otp,
              localeOfRequest(ctx?.request?.headers ?? ctx?.headers)
            )
          )
        },
      }),
      passkey({ rpName: "Eve" }),
      // A4: sign in by texting the code the page shows to one's own agent number, from the proved phone.
      textSignIn(db),
      organization({
        allowUserToCreateOrganization: true,
        creatorRole: "owner",
        invitationExpiresIn: INVITATION_DAYS * 24 * 60 * 60,
        async sendInvitationEmail(
          { id, email, organization: org, inviter },
          request
        ) {
          // The configured URL first: a request's own Host header is the caller's to choose, and this link is mailed to a
          // third party under our name.
          const origin = new URL(baseURL ?? request?.url ?? "").origin
          await sendEmail(
            await workspaceInviteEmail(
              { email },
              {
                workspace: org.name,
                inviter: inviter.user.name,
                invitationId: id,
                days: INVITATION_DAYS,
              },
              origin,
              localeOfRequest(request?.headers)
            )
          )
        },
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>

/** A verified identity: who is calling and in which workspace (tenant). Never taken from a cookie's presence alone. */
export type Caller = {
  userId: string
  email: string
  name: string
  /** The active workspace, or null for a person who has none yet. */
  organizationId: string | null
}

/** The verified caller for a request, or null when there is no valid session. One session read. */
export async function getCaller(
  auth: Auth,
  headers: Headers
): Promise<Caller | null> {
  const session = await auth.api.getSession({ headers })
  if (!session) return null
  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    organizationId: session.session.activeOrganizationId ?? null,
  }
}
