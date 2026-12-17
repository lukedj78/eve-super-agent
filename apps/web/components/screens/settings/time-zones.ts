// The time zones a person can pick on the profile (G1), with their offset now: "Europe/Rome (GMT+1)".

export type ZoneOption = { value: string; label: string }

/** The value that means "this device's own time zone": stored as null. */
export const AUTO_ZONE = "auto"

function offset(zone: string, at: Date): string {
  try {
    const part = new Intl.DateTimeFormat("en", {
      timeZone: zone,
      timeZoneName: "shortOffset",
    })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")
    return part?.value ?? ""
  } catch {
    return ""
  }
}

/** Every zone this runtime knows, by name, with its offset; the stored one first among equals if it is unusual. */
export function zoneOptions(at = new Date()): ZoneOption[] {
  const zones =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : ["UTC"]
  return zones.map((zone) => ({ value: zone, label: zoneLabel(zone, at) }))
}

export function zoneLabel(zone: string, at = new Date()): string {
  const off = offset(zone, at)
  return off ? `${zone.replaceAll("_", " ")} (${off})` : zone
}

/** The browser's own zone, or null on the server. */
export function deviceZone(): string | null {
  if (typeof window === "undefined") return null
  return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null
}
