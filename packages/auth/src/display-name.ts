/** A web address or a bare domain (`label.tld`), which mail clients turn into a link. A lone initial ("J.R. Smith") is fine. */
function looksLikeAddress(name: string): boolean {
  return /\b(?:https?|www)\b|[\p{L}\p{N}-]\.[\p{L}]{2,}/iu.test(name)
}

/** The longest display name: it is printed in the greeting of every email and in the avatar's initials. */
export const DISPLAY_NAME_MAX_LENGTH = 60

/**
 * A plain name: letters (any script), spaces, apostrophes, hyphens and dots, and no web address. The name typed at
 * sign-up is printed in the greeting of the code email, so anything that could carry a link or markup is refused.
 */
export function isSafeDisplayName(value: string): boolean {
  const name = value.trim()
  if (name.length < 1 || name.length > DISPLAY_NAME_MAX_LENGTH) return false
  if (!/^[\p{L}\p{M}][\p{L}\p{M} '’.-]*$/u.test(name)) return false
  return !looksLikeAddress(name)
}

/** The longest workspace name. */
export const WORKSPACE_NAME_MAX_LENGTH = 60

/**
 * A workspace name: letters (any script), digits, spaces and a few marks ('’.&_-), and no web address. It is printed in
 * the subject and the body of the invitation email, which anyone invited receives from us, so a name that carries a link
 * or markup is refused (a phishing line with our sender on it).
 */
export function isSafeWorkspaceName(value: string): boolean {
  const name = value.trim()
  if (name.length < 1 || name.length > WORKSPACE_NAME_MAX_LENGTH) return false
  if (!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} '’.&_-]*$/u.test(name)) return false
  return !looksLikeAddress(name)
}

/** True for an IANA time zone this runtime knows (Europe/Rome, America/New_York, UTC). */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 64) return false
  try {
    new Intl.DateTimeFormat("en", { timeZone: value })
    return true
  } catch {
    return false
  }
}
