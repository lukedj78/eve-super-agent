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
  return !/\b(?:https?|www)\b|\.\w{2,}\//i.test(name)
}
