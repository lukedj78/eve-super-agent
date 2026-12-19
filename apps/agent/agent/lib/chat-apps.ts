import type { SessionAuthContext } from "eve/context"

/** The apps a person can connect (G2) and turn off for one chat (B10). */
export const INTEGRATION_APPS = [
  "gmail",
  "calendar",
  "contacts",
  "github",
  "slack",
  "linear",
  "notion",
] as const

/** The caller with the apps turned off for this turn; unchanged when there are none or no caller. */
export function withAppsOff(
  caller: SessionAuthContext | null,
  off: readonly string[]
): SessionAuthContext | null {
  if (!caller) return null
  const attributes = { ...caller.attributes }
  delete attributes.apps_off
  return off.length
    ? { ...caller, attributes: { ...attributes, apps_off: off.join(",") } }
    : { ...caller, attributes }
}
