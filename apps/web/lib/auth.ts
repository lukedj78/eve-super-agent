import "server-only"

import { type Auth, createAuth } from "@eve-super-agent/auth"
import { getDb } from "@eve-super-agent/db"
import { createEmailSender } from "@eve-super-agent/email/send"

const g = globalThis as unknown as { __eveAuth?: Auth }

/** A comma-separated list of addresses, lower case. */
const list = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)

/** The Better Auth instance, built on first use (never on import: `next build` has no database or secret). */
export function getAuth(): Auth {
  if (!g.__eveAuth) {
    const secret = process.env.BETTER_AUTH_SECRET
    if (!secret)
      throw new Error("BETTER_AUTH_SECRET is not set (see .env.example)")
    // Production: the app's URL. A Vercel preview leaves it unset and the deployment URL is used.
    const baseURL =
      process.env.BETTER_AUTH_URL ??
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined)
    g.__eveAuth = createAuth({
      db: getDb(),
      secret,
      baseURL,
      sendEmail: createEmailSender(),
      rootAdmins: () => list(process.env.ADMIN_EMAILS),
      signupMode: () =>
        process.env.SIGNUP_MODE === "invite" ? "invite" : "open",
    })
  }
  return g.__eveAuth
}
