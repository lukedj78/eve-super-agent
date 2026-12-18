import "server-only"

import {
  getCaller,
  tenantOf,
  type Caller,
  type TenantCaller,
} from "@eve-super-agent/auth"
import { getDb, schema } from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { headers } from "next/headers"
import { cache } from "react"

import { getAuth } from "@/lib/auth"

/** The verified caller of this request (never a cookie's presence alone), or null when nobody is signed in. */
export const getSessionCaller = cache(async (): Promise<Caller | null> => {
  // The request first: it marks the page as dynamic, so `next build` stops here and never needs a secret or a database.
  const requestHeaders = await headers()
  return getCaller(getAuth(), requestHeaders)
})

/**
 * The caller's workspace (tenant), with their membership read again from the database: null when they have none, or
 * were removed from the one their session points at. The same check the agent makes on every request.
 */
export const getSessionTenant = cache(
  async (): Promise<TenantCaller | null> => {
    const caller = await getSessionCaller()
    return caller ? tenantOf(getDb(), caller) : null
  }
)

/** The caller's workspace, for the user menu, the new chat's greeting and its public addresses. Null without one. */
export const getSessionWorkspace = cache(
  async (): Promise<{ id: string; name: string; slug: string } | null> => {
    const tenant = await getSessionTenant()
    if (!tenant) return null
    const [row] = await getDb()
      .select({
        id: schema.organization.id,
        name: schema.organization.name,
        slug: schema.organization.slug,
      })
      .from(schema.organization)
      .where(eq(schema.organization.id, tenant.organizationId))
      .limit(1)
    return row ?? null
  }
)

/** When the caller's session began (their last sign-in, or passkey unlock), or null without a session. */
export const getSessionSignedInAt = cache(async (): Promise<Date | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() })
  return session ? new Date(session.session.createdAt) : null
})
