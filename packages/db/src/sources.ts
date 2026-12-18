import { randomUUID } from "node:crypto"

import { and, asc, desc, eq, gte } from "drizzle-orm"

import type { Db } from "./client.ts"
import { user } from "./schema/auth.ts"
import { knowledgeSource, sourceCitation } from "./schema/sources.ts"
import { channelName } from "./watch.ts"

// Company knowledge sources (F6). An owner or admin adds a website or help centre by its address, a Notion space
// (read through their own Notion connection) or Slack channels of the workspace, names it and says who may see answers
// drawn from it. Syncing a source and quoting it in answers are the agent's part (a separate step): a new source waits,
// and the citations stay empty until then. Every read and write is for one workspace.

export const SOURCE_KINDS = [
  "website",
  "helpdesk",
  "notion",
  "drive",
  "channels",
] as const
export type SourceKindId = (typeof SOURCE_KINDS)[number]
/** The kinds a person can add today; Drive comes with the Google Drive connection. */
export const ADDABLE_SOURCE_KINDS = [
  "website",
  "helpdesk",
  "notion",
  "channels",
] as const
export type AddableSourceKind = (typeof ADDABLE_SOURCE_KINDS)[number]
export const SOURCE_AUDIENCES = ["everyone", "managers"] as const
export type SourceAudience = (typeof SOURCE_AUDIENCES)[number]
export type SourceStatusId =
  "pending" | "syncing" | "synced" | "error" | "paused"

const isIn =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === "string" && (list as readonly string[]).includes(value)
export const isAddableSourceKind = isIn(ADDABLE_SOURCE_KINDS)
export const isSourceAudience = isIn(SOURCE_AUDIENCES)

export class SourceInputError extends Error {
  readonly field: "name" | "location" | "kind"
  constructor(field: "name" | "location" | "kind") {
    super(`Source: invalid ${field}`)
    this.field = field
  }
}

/** An https address as kept: without its fragment; null when it is not one. Notion's addresses must be Notion's. */
export function sourceAddress(raw: string, kind: AddableSourceKind) {
  try {
    const value = String(raw ?? "").trim()
    const url = new URL(
      /^https?:\/\//i.test(value) ? value : `https://${value}`
    )
    if (url.protocol !== "https:" || !url.hostname.includes(".")) return null
    if (url.username || url.password) return null
    if (kind === "notion" && !/(^|\.)notion\.(so|site)$/i.test(url.hostname))
      return null
    url.hash = ""
    return url.toString().slice(0, 500)
  } catch {
    return null
  }
}

/** Slack channel names separated by spaces or commas, each with its #; null when one is not a channel name. */
export function sourceChannels(raw: string): string | null {
  const names = String(raw ?? "")
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(channelName)
  if (!names.length || names.length > 20 || names.some((name) => !name))
    return null
  return [...new Set(names)].join(" ")
}

export type SourceRecord = {
  id: string
  kind: SourceKindId
  name: string
  location: string
  audience: SourceAudience
  status: SourceStatusId
  items: number | null
  lastSyncedAt: Date | null
  lastError: string | null
}

export async function listSources(
  db: Db,
  organizationId: string
): Promise<SourceRecord[]> {
  return db
    .select({
      id: knowledgeSource.id,
      kind: knowledgeSource.kind,
      name: knowledgeSource.name,
      location: knowledgeSource.location,
      audience: knowledgeSource.audience,
      status: knowledgeSource.status,
      items: knowledgeSource.items,
      lastSyncedAt: knowledgeSource.lastSyncedAt,
      lastError: knowledgeSource.lastError,
    })
    .from(knowledgeSource)
    .where(eq(knowledgeSource.organizationId, organizationId))
    .orderBy(asc(knowledgeSource.createdAt))
}

function cleanName(raw: string) {
  const name = String(raw ?? "")
    .trim()
    .replace(/\s+/g, " ")
  if (!name || name.length > 80) throw new SourceInputError("name")
  return name
}

export async function addSource(
  db: Db,
  organizationId: string,
  by: string,
  input: { kind: string; name: string; location: string; audience: string }
): Promise<SourceRecord> {
  if (!isAddableSourceKind(input.kind)) throw new SourceInputError("kind")
  const name = cleanName(input.name)
  const location =
    input.kind === "channels"
      ? sourceChannels(input.location)
      : sourceAddress(input.location, input.kind)
  if (!location) throw new SourceInputError("location")
  const audience = isSourceAudience(input.audience)
    ? input.audience
    : "everyone"
  const id = randomUUID()
  await db.insert(knowledgeSource).values({
    id,
    organizationId,
    kind: input.kind,
    name,
    location,
    audience,
    addedBy: by,
  })
  return {
    id,
    kind: input.kind,
    name,
    location,
    audience,
    status: "pending",
    items: null,
    lastSyncedAt: null,
    lastError: null,
  }
}

const mine = (organizationId: string, id: string) =>
  and(
    eq(knowledgeSource.organizationId, organizationId),
    eq(knowledgeSource.id, id)
  )

/** Renames a source, changes who sees what it holds, or pauses and resumes it. Null when there is no such source. */
export async function updateSource(
  db: Db,
  organizationId: string,
  id: string,
  change: { name?: string; audience?: string; paused?: boolean }
): Promise<{ name: string } | null> {
  const [row] = await db
    .select({ status: knowledgeSource.status, name: knowledgeSource.name })
    .from(knowledgeSource)
    .where(mine(organizationId, id))
    .limit(1)
  if (!row) return null
  const set: Partial<typeof knowledgeSource.$inferInsert> = {}
  if (change.name !== undefined) set.name = cleanName(change.name)
  if (change.audience !== undefined && isSourceAudience(change.audience))
    set.audience = change.audience
  if (change.paused === true) set.status = "paused"
  if (change.paused === false && row.status === "paused") set.status = "pending"
  if (Object.keys(set).length)
    await db.update(knowledgeSource).set(set).where(mine(organizationId, id))
  return { name: set.name ?? row.name }
}

/** Asks for a source that stopped answering to be synced again: it waits, without its last error. */
export async function retrySource(
  db: Db,
  organizationId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .update(knowledgeSource)
    .set({ status: "pending", lastError: null })
    .where(mine(organizationId, id))
    .returning({ id: knowledgeSource.id })
  return rows.length > 0
}

export async function removeSource(
  db: Db,
  organizationId: string,
  id: string
): Promise<{ name: string } | null> {
  const [row] = await db
    .delete(knowledgeSource)
    .where(mine(organizationId, id))
    .returning({ name: knowledgeSource.name })
  return row ?? null
}

export type CitationRecord = {
  id: string
  quote: string
  source: string
  place: string
  askedBy: string | null
  askedAt: Date
}

/** What Eve quoted from the workspace's sources in the last `days` days, newest first. */
export async function listRecentCitations(
  db: Db,
  organizationId: string,
  days = 7,
  now: Date = new Date()
): Promise<CitationRecord[]> {
  return db
    .select({
      id: sourceCitation.id,
      quote: sourceCitation.quote,
      source: knowledgeSource.name,
      place: sourceCitation.place,
      askedBy: user.name,
      askedAt: sourceCitation.askedAt,
    })
    .from(sourceCitation)
    .innerJoin(knowledgeSource, eq(knowledgeSource.id, sourceCitation.sourceId))
    .leftJoin(user, eq(user.id, sourceCitation.askedBy))
    .where(
      and(
        eq(sourceCitation.organizationId, organizationId),
        gte(
          sourceCitation.askedAt,
          new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
        )
      )
    )
    .orderBy(desc(sourceCitation.askedAt))
    .limit(20)
}
