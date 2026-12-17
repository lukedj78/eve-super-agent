import "server-only"

import { getCaller, type Caller } from "@eve-super-agent/auth"
import { headers } from "next/headers"
import { cache } from "react"

import { getAuth } from "@/lib/auth"

/** The verified caller of this request (never a cookie's presence alone), or null when nobody is signed in. */
export const getSessionCaller = cache(async (): Promise<Caller | null> => {
  return getCaller(getAuth(), await headers())
})
