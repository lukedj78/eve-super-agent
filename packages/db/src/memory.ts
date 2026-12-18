import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member, user } from "./schema/auth.ts"
import { memory, memorySettings } from "./schema/memory.ts"

// What Eve remembers (US-4, T-17), for the memory pages (F1, F2, F3) and, later, the agent's recall before each turn.
// Every function takes the tenant that route auth verified, and a personal fact also the person: a fact is found only
// in its workspace, and a personal one only by its person. Who may change team facts (owners and admins) is the
// caller's to check.

export const MEMORY_CATEGORIES = [
  "preferences",
  "people",
  "projects",
  "work",
] as const
export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number]
export type MemorySource = "chat" | "import" | "you" | "agent"

export const MEMORY_TEXT_MAX_LENGTH = 500
export const MEMORY_CHANNEL_MAX_LENGTH = 80

export type PersonalMemory = {
  id: string
  text: string
  category: MemoryCategory
  source: MemorySource
  sourceLabel: string | null
  createdAt: Date
  updatedAt: Date
}

export type TeamMemoryRecord = {
  id: string
  text: string
  /** Null: the whole workspace. */
  channel: string | null
  status: "active" | "suggested"
  /** Who wrote it: a person of the workspace, or the agent. Null when that account was deleted. */
  author:
    { kind: "person"; id: string; name: string } | { kind: "agent" } | null
  createdAt: Date
  updatedAt: Date
}

export type MemorySettingsRecord = { save: boolean; askFirst: boolean }

/** A write the memory refuses, named so the caller can say why in its own words. */
export class MemoryInputError extends Error {
  readonly code: "text" | "category" | "channel"
  constructor(code: MemoryInputError["code"]) {
    super(`Invalid memory ${code}`)
    this.name = "MemoryInputError"
    this.code = code
  }
}

export function isMemoryCategory(value: unknown): value is MemoryCategory {
  return (
    typeof value === "string" &&
    (MEMORY_CATEGORIES as readonly string[]).includes(value)
  )
}

function cleanText(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim()
  if (!clean || clean.length > MEMORY_TEXT_MAX_LENGTH)
    throw new MemoryInputError("text")
  return clean
}

/** A channel as people write it, with its #; null for the whole workspace. */
function cleanChannel(channel: string | null | undefined): string | null {
  if (channel == null) return null
  const name = channel.trim().replace(/^#+/, "").trim()
  if (!name) return null
  if (name.length > MEMORY_CHANNEL_MAX_LENGTH || /\s/.test(name))
    throw new MemoryInputError("channel")
  return `#${name.toLowerCase()}`
}

const personal = (organizationId: string, userId: string) =>
  and(
    eq(memory.organizationId, organizationId),
    eq(memory.scope, "person"),
    eq(memory.userId, userId)
  )

const personalColumns = {
  id: memory.id,
  text: memory.text,
  category: memory.category,
  source: memory.source,
  sourceLabel: memory.sourceLabel,
  createdAt: memory.createdAt,
  updatedAt: memory.updatedAt,
}

const toPersonal = (
  row: { category: string | null } & Omit<PersonalMemory, "category">
): PersonalMemory => ({
  ...row,
  category: row.category as MemoryCategory,
  createdAt: new Date(row.createdAt),
  updatedAt: new Date(row.updatedAt),
})

/** A person's facts in a workspace, newest first; `query` narrows them to those that contain it. */
export async function listPersonalMemories(
  db: Db,
  organizationId: string,
  userId: string,
  query = ""
): Promise<PersonalMemory[]> {
  const words = query.trim()
  const rows = await db
    .select(personalColumns)
    .from(memory)
    .where(
      words
        ? and(
            personal(organizationId, userId),
            ilike(memory.text, `%${words.replace(/[\\%_]/g, "\\$&")}%`)
          )
        : personal(organizationId, userId)
    )
    .orderBy(desc(memory.createdAt), asc(memory.id))
  return rows.map(toPersonal)
}

/** Adds facts about a person; returns them as saved. */
export async function addPersonalMemories(
  db: Db,
  organizationId: string,
  userId: string,
  facts: readonly {
    text: string
    category: MemoryCategory
    source: MemorySource
    sourceLabel?: string | null
  }[]
): Promise<PersonalMemory[]> {
  if (facts.length === 0) return []
  const values = facts.map((fact) => {
    if (!isMemoryCategory(fact.category)) throw new MemoryInputError("category")
    return {
      id: crypto.randomUUID(),
      organizationId,
      scope: "person" as const,
      userId,
      category: fact.category,
      text: cleanText(fact.text),
      source: fact.source,
      sourceLabel: fact.sourceLabel ?? null,
      createdBy: fact.source === "agent" ? null : userId,
    }
  })
  const rows = await db.insert(memory).values(values).returning(personalColumns)
  return rows.map(toPersonal)
}

/** Corrects a person's fact. Null when that person has no fact with that id in this workspace. */
export async function updatePersonalMemory(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  patch: { text?: string; category?: MemoryCategory }
): Promise<PersonalMemory | null> {
  const values: Partial<typeof memory.$inferInsert> = { updatedAt: new Date() }
  if (patch.text !== undefined) values.text = cleanText(patch.text)
  if (patch.category !== undefined) {
    if (!isMemoryCategory(patch.category))
      throw new MemoryInputError("category")
    values.category = patch.category
  }
  const [row] = await db
    .update(memory)
    .set(values)
    .where(and(personal(organizationId, userId), eq(memory.id, id)))
    .returning(personalColumns)
  return row ? toPersonal(row) : null
}

/** Forgets a person's fact. False when that person has no fact with that id in this workspace. */
export async function deletePersonalMemory(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
) {
  const deleted = await db
    .delete(memory)
    .where(and(personal(organizationId, userId), eq(memory.id, id)))
    .returning({ id: memory.id })
  return deleted.length > 0
}

export async function getMemorySettings(
  db: Db,
  organizationId: string,
  userId: string
): Promise<MemorySettingsRecord> {
  const [row] = await db
    .select({ save: memorySettings.save, askFirst: memorySettings.askFirst })
    .from(memorySettings)
    .where(
      and(
        eq(memorySettings.organizationId, organizationId),
        eq(memorySettings.userId, userId)
      )
    )
    .limit(1)
  return row ?? { save: true, askFirst: false }
}

export async function saveMemorySettings(
  db: Db,
  organizationId: string,
  userId: string,
  settings: MemorySettingsRecord
): Promise<void> {
  const values = {
    save: Boolean(settings.save),
    askFirst: Boolean(settings.askFirst),
  }
  await db
    .insert(memorySettings)
    .values({ organizationId, userId, ...values })
    .onConflictDoUpdate({
      target: [memorySettings.organizationId, memorySettings.userId],
      set: values,
    })
}

const team = (organizationId: string) =>
  and(eq(memory.organizationId, organizationId), eq(memory.scope, "team"))
const authorName = sql<
  string | null
>`(select ${user.name} from ${user} where ${user.id} = ${memory.createdBy})`

const teamColumns = {
  id: memory.id,
  text: memory.text,
  channel: memory.channel,
  status: memory.status,
  source: memory.source,
  createdBy: memory.createdBy,
  authorName,
  createdAt: memory.createdAt,
  updatedAt: memory.updatedAt,
}

type TeamRow = {
  id: string
  text: string
  channel: string | null
  status: "active" | "suggested"
  source: MemorySource
  createdBy: string | null
  authorName: string | null
  createdAt: Date
  updatedAt: Date
}

const toTeam = (row: TeamRow): TeamMemoryRecord => ({
  id: row.id,
  text: row.text,
  channel: row.channel,
  status: row.status,
  author:
    row.source === "agent"
      ? { kind: "agent" }
      : row.createdBy && row.authorName
        ? { kind: "person", id: row.createdBy, name: row.authorName }
        : null,
  createdAt: new Date(row.createdAt),
  updatedAt: new Date(row.updatedAt),
})

/** The workspace's team facts: workspace-wide first, then by channel, the latest change first within each. */
export async function listTeamMemories(
  db: Db,
  organizationId: string,
  status: "active" | "suggested" = "active"
): Promise<TeamMemoryRecord[]> {
  const rows = await db
    .select(teamColumns)
    .from(memory)
    .where(and(team(organizationId), eq(memory.status, status)))
    .orderBy(
      sql`${memory.channel} asc nulls first`,
      desc(memory.updatedAt),
      asc(memory.id)
    )
  return (rows as TeamRow[]).map(toTeam)
}

async function getTeamMemory(db: Db, organizationId: string, id: string) {
  const [row] = await db
    .select(teamColumns)
    .from(memory)
    .where(and(team(organizationId), eq(memory.id, id)))
    .limit(1)
  return row ? toTeam(row as TeamRow) : null
}

/**
 * Adds a team fact. A person's is kept at once; the agent's waits as a suggestion for an owner or admin. The person
 * must be a member of the workspace.
 */
export async function addTeamMemory(
  db: Db,
  organizationId: string,
  actor: { userId: string } | { agent: true },
  input: { text: string; channel?: string | null }
): Promise<TeamMemoryRecord> {
  if ("userId" in actor) {
    const [row] = await db
      .select({ id: member.id })
      .from(member)
      .where(
        and(
          eq(member.organizationId, organizationId),
          eq(member.userId, actor.userId)
        )
      )
      .limit(1)
    if (!row) throw new Error("Not a member of this workspace")
  }
  const id = crypto.randomUUID()
  await db.insert(memory).values({
    id,
    organizationId,
    scope: "team",
    channel: cleanChannel(input.channel),
    text: cleanText(input.text),
    source: "userId" in actor ? "you" : "agent",
    status: "userId" in actor ? "active" : "suggested",
    createdBy: "userId" in actor ? actor.userId : null,
  })
  return (await getTeamMemory(db, organizationId, id))!
}

/** Changes a team fact or a suggestion. Null when the workspace has none with that id. */
export async function updateTeamMemory(
  db: Db,
  organizationId: string,
  id: string,
  patch: { text?: string; channel?: string | null; status?: "active" }
): Promise<TeamMemoryRecord | null> {
  const values: Partial<typeof memory.$inferInsert> = { updatedAt: new Date() }
  if (patch.text !== undefined) values.text = cleanText(patch.text)
  if (patch.channel !== undefined) values.channel = cleanChannel(patch.channel)
  if (patch.status === "active") values.status = "active"
  const updated = await db
    .update(memory)
    .set(values)
    .where(and(team(organizationId), eq(memory.id, id)))
    .returning({ id: memory.id })
  return updated.length ? getTeamMemory(db, organizationId, id) : null
}

/** Forgets a team fact or discards a suggestion. False when the workspace has none with that id. */
export async function deleteTeamMemory(
  db: Db,
  organizationId: string,
  id: string
) {
  const deleted = await db
    .delete(memory)
    .where(and(team(organizationId), eq(memory.id, id)))
    .returning({ id: memory.id })
  return deleted.length > 0
}

/**
 * What the agent recalls before a turn (to be wired with the agent): the person's own facts first (they win over the
 * team's), then the team's for the whole workspace and for the channel the turn comes from. Suggestions are left out.
 */
export async function recallMemories(
  db: Db,
  organizationId: string,
  userId: string,
  channel?: string | null
): Promise<{ person: PersonalMemory[]; team: TeamMemoryRecord[] }> {
  const where = cleanChannel(channel)
  const [person, teamRows] = await Promise.all([
    listPersonalMemories(db, organizationId, userId),
    db
      .select(teamColumns)
      .from(memory)
      .where(
        and(
          team(organizationId),
          eq(memory.status, "active"),
          where
            ? or(isNull(memory.channel), eq(memory.channel, where))
            : isNull(memory.channel)
        )
      )
      .orderBy(sql`${memory.channel} asc nulls first`, desc(memory.updatedAt)),
  ])
  return { person, team: (teamRows as TeamRow[]).map(toTeam) }
}
