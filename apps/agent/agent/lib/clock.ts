// The time of day for the person reading, in their own zone.

/** "14:05" in the person's zone from the profile, else UTC with its name. */
export function clock(timezone: unknown, at = new Date()): string {
  const zone = typeof timezone === "string" && timezone ? timezone : undefined
  try {
    const time = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: zone ?? "UTC",
    }).format(at)
    return zone ? time : `${time} UTC`
  } catch {
    return clock(undefined, at)
  }
}
