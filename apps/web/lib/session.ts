import "server-only"

import {
  getCaller,
  tenantOf,
  type Caller,
  type TenantCaller,
} from "@eve-super-agent/auth"
import { getDb } from "@eve-super-agent/db"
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
