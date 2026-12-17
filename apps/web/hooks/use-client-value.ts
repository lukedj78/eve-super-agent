"use client"

import { useSyncExternalStore } from "react"

const never = () => () => {}

/**
 * A value only the browser knows (its time zone, whether it can make a passkey, that the page has mounted), read
 * without an effect: `server` on the server and during hydration, then `read()` in the browser.
 */
export function useClientValue<T>(read: () => T, server: T): T {
  return useSyncExternalStore(never, read, () => server)
}
