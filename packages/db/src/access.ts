import { and, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { accessPolicy } from "./schema/access.ts"
import { member } from "./schema/auth.ts"

// Who can use Eve (H8). Owners can always ask and approve; admins and members have a level each, and so has everyone
// else Eve meets in a channel without an account in the workspace. Each channel says whom Eve answers there; people
// listed by name have their own level, over their role's. Careful defaults: members ask and approve, others nothing,
// and every channel answers members only.

export const ACCESS_LEVELS = ["approve", "ask", "none"] as const
export type AccessLevel = (typeof ACCESS_LEVELS)[number]
export const ACCESS_ROLES = ["admin", "member", "guest"] as const
export type AccessRole = (typeof ACCESS_ROLES)[number]
export const ACCESS_CHANNELS = [
  "slack",
  "discord",
  "email",
  "texts",
  "github",
  "linear",
] as const
export type AccessChannel = (typeof ACCESS_CHANNELS)[number]
export const ACCESS_WHO = ["everyone", "members", "nobody"] as const
export type AccessWho = (typeof ACCESS_WHO)[number]

export const DEFAULT_ROLE_ACCESS: Record<AccessRole, AccessLevel> = {
  admin: "approve",
  member: "approve",
  guest: "none",
}
export const DEFAULT_CHANNEL_ACCESS: AccessWho = "members"

const isIn =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === "string" && (list as readonly string[]).includes(value)
export const isAccessLevel = isIn(ACCESS_LEVELS)
export const isAccessRole = isIn(ACCESS_ROLES)
export const isAccessChannel = isIn(ACCESS_CHANNELS)
export const isAccessWho = isIn(ACCESS_WHO)

export type AccessPolicy = {
  roles: Record<AccessRole, AccessLevel>
  channels: Record<AccessChannel, AccessWho>
  /** Only people still in the workspace, and never an owner. */
  people: Record<string, AccessLevel>
}

async function row(db: Db, organizationId: string) {
  const [found] = await db
    .select()
    .from(accessPolicy)
    .where(eq(accessPolicy.organizationId, organizationId))
    .limit(1)
  return found
}

/** The workspace's rules, with the defaults wherever it chose nothing. */
export async function getAccessPolicy(
  db: Db,
  organizationId: string
): Promise<AccessPolicy> {
  const [found, members] = await Promise.all([
    row(db, organizationId),
    db
      .select({ userId: member.userId, role: member.role })
      .from(member)
      .where(eq(member.organizationId, organizationId)),
  ])
  const roles = { ...DEFAULT_ROLE_ACCESS }
  for (const role of ACCESS_ROLES) {
    const level = found?.roles[role]
    if (isAccessLevel(level)) roles[role] = level
  }
  const channels = Object.fromEntries(
    ACCESS_CHANNELS.map((channel) => {
      const who = found?.channels[channel]
      return [channel, isAccessWho(who) ? who : DEFAULT_CHANNEL_ACCESS]
    })
  ) as Record<AccessChannel, AccessWho>
  const people: Record<string, AccessLevel> = {}
  for (const { userId, role } of members) {
    const level = found?.people[userId]
    if (role !== "owner" && isAccessLevel(level)) people[userId] = level
  }
  return { roles, channels, people }
}

async function write(
  db: Db,
  organizationId: string,
  updatedBy: string,
  change: (current: {
    roles: Record<string, string>
    channels: Record<string, string>
    people: Record<string, string>
  }) => Partial<{
    roles: Record<string, string>
    channels: Record<string, string>
    people: Record<string, string>
  }>
) {
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(accessPolicy)
      .where(eq(accessPolicy.organizationId, organizationId))
      .for("update")
      .limit(1)
    const next = change({
      roles: current?.roles ?? {},
      channels: current?.channels ?? {},
      people: current?.people ?? {},
    })
    await tx
      .insert(accessPolicy)
      .values({ organizationId, ...next, updatedBy })
      .onConflictDoUpdate({
        target: accessPolicy.organizationId,
        set: { ...next, updatedBy },
      })
  })
}

/** Sets a role's level; answers the level it had before. The caller has checked the person's role. */
export async function setRoleAccess(
  db: Db,
  organizationId: string,
  updatedBy: string,
  role: AccessRole,
  level: AccessLevel
): Promise<AccessLevel> {
  if (!isAccessRole(role)) throw new Error(`Unknown role: ${String(role)}`)
  if (!isAccessLevel(level)) throw new Error(`Unknown level: ${String(level)}`)
  const before = (await getAccessPolicy(db, organizationId)).roles[role]
  await write(db, organizationId, updatedBy, ({ roles }) => ({
    roles: { ...roles, [role]: level },
  }))
  return before
}

/** Sets whom Eve answers in a channel; answers what it was before. */
export async function setChannelAccess(
  db: Db,
  organizationId: string,
  updatedBy: string,
  channel: AccessChannel,
  who: AccessWho
): Promise<AccessWho> {
  if (!isAccessChannel(channel))
    throw new Error(`Unknown channel: ${String(channel)}`)
  if (!isAccessWho(who)) throw new Error(`Unknown choice: ${String(who)}`)
  const before = (await getAccessPolicy(db, organizationId)).channels[channel]
  await write(db, organizationId, updatedBy, ({ channels }) => ({
    channels: { ...channels, [channel]: who },
  }))
  return before
}

/**
 * Lists a person by name with their own level, or takes them off the list (null). Only a member of the workspace who
 * is not an owner can be listed; answers false when the person is not one, and their level before otherwise.
 */
export async function setPersonAccess(
  db: Db,
  organizationId: string,
  updatedBy: string,
  userId: string,
  level: AccessLevel | null
): Promise<{ ok: false } | { ok: true; before: AccessLevel | null }> {
  if (level !== null && !isAccessLevel(level))
    throw new Error(`Unknown level: ${String(level)}`)
  const [found] = await db
    .select({ role: member.role })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId))
    )
    .limit(1)
  if (!found || found.role === "owner") return { ok: false }
  const before =
    (await getAccessPolicy(db, organizationId)).people[userId] ?? null
  await write(db, organizationId, updatedBy, ({ people }) => {
    const next = { ...people }
    if (level === null) delete next[userId]
    else next[userId] = level
    return { people: next }
  })
  return { ok: true, before }
}

/**
 * What a person may do with Eve (H8): an owner always approves; someone listed by name has their own level; a member
 * or admin their role's; anyone without an account in the workspace (`role` null) the level for everyone else.
 */
export function accessLevelOf(
  policy: AccessPolicy,
  person: { userId: string | null; role: string | null }
): AccessLevel {
  if (person.role === "owner") return "approve"
  if (person.userId && person.role) {
    const listed = policy.people[person.userId]
    if (listed) return listed
    return person.role === "admin" ? policy.roles.admin : policy.roles.member
  }
  return policy.roles.guest
}

/**
 * Whether Eve answers this person on a channel (H8): the channel answers nobody, members only, or everyone; and the
 * person's own level must not be none. The web app is not a channel: there only the level counts.
 */
export function answersOn(
  policy: AccessPolicy,
  channel: string | null,
  person: { userId: string | null; role: string | null }
): { answer: boolean; level: AccessLevel } {
  const level = accessLevelOf(policy, person)
  if (level === "none") return { answer: false, level }
  if (channel && isAccessChannel(channel)) {
    const who = policy.channels[channel]
    if (who === "nobody") return { answer: false, level }
    if (who === "members" && !person.role) return { answer: false, level }
  }
  return { answer: true, level }
}
