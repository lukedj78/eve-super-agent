import { type Db, schema } from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"

import { type Auth, type Caller, createAuth, getCaller } from "./auth.ts"

/** A person who is signed in AND a member of the workspace the request acts in. */
export type TenantCaller = {
  userId: string
  email: string
  name: string
  /** The tenant: the organization the session is active in, checked against `member` on this very call. */
  organizationId: string
  /** owner, admin or member. */
  role: string
}

/**
 * The verified caller for a request, with the tenant. Null for no session, no active workspace, or a workspace the
 * person no longer belongs to. The session's `activeOrganizationId` is set when the session is created, so membership is
 * read again here on every call: someone removed from a workspace loses it at once, not when the session expires.
 */
export async function getTenantCaller(
  auth: Auth,
  db: Db,
  headers: Headers
): Promise<TenantCaller | null> {
  const caller = await getCaller(auth, headers)
  return caller ? tenantOf(db, caller) : null
}

/** The tenant of a caller already read from the session: their active workspace, if they are still a member of it. */
export async function tenantOf(
  db: Db,
  caller: Caller
): Promise<TenantCaller | null> {
  if (!caller.organizationId) return null
  const [membership] = await db
    .select({ role: schema.member.role })
    .from(schema.member)
    .where(
      and(
        eq(schema.member.userId, caller.userId),
        eq(schema.member.organizationId, caller.organizationId)
      )
    )
    .limit(1)
  if (!membership) return null
  return {
    userId: caller.userId,
    email: caller.email,
    name: caller.name,
    organizationId: caller.organizationId,
    role: membership.role,
  }
}

/**
 * A reader of sessions for a service that does not sign anyone in (the agent). It is the same Better Auth, with the same
 * secret and database, so it understands the same cookie; it cannot send email, so nothing here can open an account.
 */
export function createTenantReader(options: {
  db: Db
  secret: string
  baseURL?: string | undefined
}): (headers: Headers) => Promise<TenantCaller | null> {
  const auth = createAuth({
    db: options.db,
    secret: options.secret,
    baseURL: options.baseURL,
    sendEmail: async () => {
      throw new Error(
        "This instance only reads sessions; it cannot send email."
      )
    },
  })
  return (headers) => getTenantCaller(auth, options.db, headers)
}
