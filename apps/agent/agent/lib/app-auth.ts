import { createTenantReader } from "@eve-super-agent/auth"
import { getDb } from "@eve-super-agent/db"
import { type AuthFn, withAuthChallenges } from "eve/channels/auth"

import { accessHere } from "./access"

type Reader = ReturnType<typeof createTenantReader>

let reader: Reader | undefined

/** The session reader, built on first use: it needs the app's database and secret, which `eve build` does not have. */
function getReader(): Reader | null {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret || !process.env.DATABASE_URL) return null
  reader ??= createTenantReader({
    db: getDb(),
    secret,
    baseURL:
      process.env.BETTER_AUTH_URL ??
      (process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : undefined),
  })
  return reader
}

/**
 * Route auth for the app's own people: the Better Auth session cookie the browser sends (the web app forwards
 * /eve/v1 to this service on its own origin), read with the same secret and database as the app. The caller is a user
 * whose id is the principal and whose workspace is `attributes.tenantId`; the workspace is checked against `member` on
 * every request, so a person removed from it is out at once. Anyone else is skipped (null), so the next entry in the walk
 * decides, and in production an unrecognised caller ends in a 401.
 *
 * eve gives a session to the identity that created it (authenticator, issuer, type, id and subject), not to its
 * attributes. The subject carries the workspace, so the same person in another workspace is someone else to eve: a chat
 * begun in Alpha stays in Alpha when they switch to Beta, and stays out of reach once they are removed from Alpha, even
 * with Beta to fall back on. With the user id alone, both would open it (found by the T-14 isolation eval).
 */
export function appSession(
  getRead: () => Reader | null = getReader
): AuthFn<Request> {
  return withAuthChallenges(
    async (request) => {
      // Cheap exit for the many callers with no cookie (service tokens, the health probe).
      if (!request.headers.get("cookie")) return null
      const read = getRead()
      if (!read) return null
      let caller: Awaited<ReturnType<Reader>>
      try {
        caller = await read(request.headers)
      } catch (error) {
        console.error(
          "[agent auth] could not read the session:",
          error instanceof Error ? error.message : error
        )
        return null
      }
      if (!caller) return null
      // H8: someone the workspace set to "none" does not use Eve, here as on the channels.
      const access = await accessHere(caller.organizationId, null, caller)
      if (!access) return null
      return {
        authenticator: "app",
        issuer: "eve-super-agent",
        principalId: caller.userId,
        principalType: "user",
        subject: workspaceSubject(caller.organizationId, caller.userId),
        attributes: {
          tenantId: caller.organizationId,
          role: caller.role,
          access,
        },
      }
    },
    [{ scheme: "Bearer" }]
  )
}

/** The subject of a person acting in a workspace: one per (workspace, person), so eve's session ownership is per tenant. */
export function workspaceSubject(
  organizationId: string,
  userId: string
): string {
  return `workspace:${organizationId}:user:${userId}`
}
