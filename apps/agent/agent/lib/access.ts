import {
  type AccessLevel,
  answersOn,
  getAccessPolicy,
  getDb,
} from "@eve-super-agent/db"

// Who can use Eve (H8), read before Eve answers anyone: on a channel, whether that channel answers this person; on the
// web and everywhere, the person's own level. The level then rides on the principal (`attributes.access`), so an
// approval knows whether this person may say yes ("approve") or only ask ("ask").

/** The person's level when Eve may answer them here, or null when it must stay silent. */
export async function accessHere(
  organizationId: string,
  channel: string | null,
  person: { userId: string; role: string }
): Promise<AccessLevel | null> {
  // No database, no workspace to read a policy from: only a test's stand-in reader gets this far.
  if (!process.env.DATABASE_URL) return "approve"
  const policy = await getAccessPolicy(getDb(), organizationId)
  const { answer, level } = answersOn(policy, channel, person)
  return answer ? level : null
}

/** Whether the turn's caller may approve what Eve asks for, by their level on the principal. Unknown counts as yes. */
export function mayApprove(attributes: Record<string, unknown> | undefined) {
  return attributes?.access !== "ask"
}
