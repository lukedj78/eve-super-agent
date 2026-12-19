import { randomUUID } from "node:crypto"

import { and, eq, inArray, isNotNull, lt, or, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import {
  addDocument,
  addDocumentVersion,
  KnowledgeInputError,
  normalizeText,
} from "./knowledge/index.ts"
import {
  knowledgeDocument,
  knowledgeDocumentVersion,
} from "./schema/knowledge.ts"
import { knowledgeSource, sourceCitation } from "./schema/sources.ts"

// Syncing a company source into the knowledge base (F6), and the passages Eve then quotes from it. A website or help
// centre is read page by page by the agent's schedule; each page is a document of the source, shown to the source's
// audience (everyone, or owners and admins only), and a page whose words changed gets a new version. The documents go
// with the source. Notion spaces and Slack channels wait for their own sync. Every write is for one workspace.

/** The kinds the schedule reads today: pages on the web. */
export const SYNCED_SOURCE_KINDS = ["website", "helpdesk"] as const
/** A synced source is read again after a day. */
export const SOURCE_SYNC_EVERY_MS = 24 * 3600_000
/** A sync that never finished (the process stopped) is taken up again after an hour. */
const SYNC_STUCK_MS = 3600_000

export type SourceToSync = {
  id: string
  organizationId: string
  kind: (typeof SYNCED_SOURCE_KINDS)[number]
  name: string
  location: string
  audience: "everyone" | "managers"
  addedBy: string | null
}

/**
 * The sources due for a sync, oldest first: new or asked again (`pending`), read more than a day ago, or stuck in a
 * sync that never finished. Each is claimed (`syncing`) as it is returned, so two runs never read the same one.
 */
export async function claimSourcesToSync(
  db: Db,
  now: Date = new Date(),
  limit = 3
): Promise<SourceToSync[]> {
  const stale = new Date(now.getTime() - SOURCE_SYNC_EVERY_MS)
  const stuck = new Date(now.getTime() - SYNC_STUCK_MS)
  const due = or(
    eq(knowledgeSource.status, "pending"),
    and(
      eq(knowledgeSource.status, "synced"),
      lt(knowledgeSource.lastSyncedAt, stale)
    ),
    and(
      eq(knowledgeSource.status, "syncing"),
      or(
        lt(knowledgeSource.lastSyncedAt, stuck),
        and(
          sql`${knowledgeSource.lastSyncedAt} is null`,
          lt(knowledgeSource.createdAt, stuck)
        )
      )
    )
  )
  const candidates = await db
    .select({ id: knowledgeSource.id })
    .from(knowledgeSource)
    .where(and(inArray(knowledgeSource.kind, [...SYNCED_SOURCE_KINDS]), due))
    .orderBy(sql`${knowledgeSource.lastSyncedAt} asc nulls first`)
    .limit(limit)
  const claimed: SourceToSync[] = []
  for (const { id } of candidates) {
    const [row] = await db
      .update(knowledgeSource)
      .set({ status: "syncing", lastSyncedAt: now })
      .where(and(eq(knowledgeSource.id, id), due))
      .returning({
        id: knowledgeSource.id,
        organizationId: knowledgeSource.organizationId,
        kind: knowledgeSource.kind,
        name: knowledgeSource.name,
        location: knowledgeSource.location,
        audience: knowledgeSource.audience,
        addedBy: knowledgeSource.addedBy,
      })
    if (row) claimed.push(row as SourceToSync)
  }
  return claimed
}

/**
 * Keeps one page of a source as its document: a new document the first time, a new version when its words changed,
 * nothing otherwise. Returns what happened.
 */
export async function keepSourcePage(
  db: Db,
  source: SourceToSync & { addedBy: string },
  page: { url: string; title: string; text: string }
): Promise<"added" | "changed" | "same"> {
  const reader = {
    organizationId: source.organizationId,
    userId: source.addedBy,
    role: "owner",
  }
  const [doc] = await db
    .select({
      id: knowledgeDocument.id,
      content: knowledgeDocumentVersion.content,
    })
    .from(knowledgeDocument)
    .innerJoin(
      knowledgeDocumentVersion,
      and(
        eq(knowledgeDocumentVersion.documentId, knowledgeDocument.id),
        eq(knowledgeDocumentVersion.version, knowledgeDocument.currentVersion)
      )
    )
    .where(
      and(
        eq(knowledgeDocument.organizationId, source.organizationId),
        eq(knowledgeDocument.sourceId, source.id),
        eq(knowledgeDocument.sourceUrl, page.url)
      )
    )
    .limit(1)
  if (!doc) {
    await addDocument(db, reader, {
      title: page.title || page.url,
      kind: "link",
      content: page.text,
      sourceUrl: page.url,
      sourceId: source.id,
      visibility: source.audience === "managers" ? "restricted" : "workspace",
    })
    return "added"
  }
  if (doc.content === normalizeText(page.text)) return "same"
  await addDocumentVersion(db, reader, doc.id, {
    content: page.text,
    note: "Synced from the source",
  })
  return "changed"
}

/** Ends a sync: synced with how many pages it holds, or the error in the reader's words. */
export async function finishSourceSync(
  db: Db,
  source: Pick<SourceToSync, "id" | "organizationId">,
  outcome: { items: number } | { error: string },
  now: Date = new Date()
): Promise<void> {
  await db
    .update(knowledgeSource)
    .set(
      "items" in outcome
        ? {
            status: "synced",
            items: outcome.items,
            lastSyncedAt: now,
            lastError: null,
          }
        : { status: "error", lastError: outcome.error.slice(0, 300) }
    )
    .where(
      and(
        eq(knowledgeSource.organizationId, source.organizationId),
        eq(knowledgeSource.id, source.id),
        // A source paused or removed while it was read stays as the person left it.
        eq(knowledgeSource.status, "syncing")
      )
    )
}

/** Why a page of a source could not be read, in words for the Sources page. */
export function sourceErrorOf(error: unknown): string {
  if (error instanceof KnowledgeInputError)
    switch (error.code) {
      case "url":
        return "The address is not a public web page."
      case "unsupported":
        return "The page is not text or HTML."
      case "tooLarge":
        return "The page is larger than 2 MB."
      case "empty":
        return "The page has no text to read."
      default:
        break
    }
  return "The site did not answer."
}

/**
 * Keeps the passages of an answer that came from a source as its citations (F6), for the person who asked. Passages
 * of documents that are not a source's are left out.
 */
export async function recordCitations(
  db: Db,
  organizationId: string,
  askedBy: string | null,
  passages: readonly { documentId: string; quote: string; place: string }[],
  now: Date = new Date()
): Promise<number> {
  if (!passages.length) return 0
  const docs = await db
    .select({ id: knowledgeDocument.id, sourceId: knowledgeDocument.sourceId })
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, organizationId),
        inArray(
          knowledgeDocument.id,
          passages.map((p) => p.documentId)
        ),
        isNotNull(knowledgeDocument.sourceId)
      )
    )
  const sourceOf = new Map(docs.map((d) => [d.id, d.sourceId!]))
  const rows = passages.flatMap((p) => {
    const sourceId = sourceOf.get(p.documentId)
    return sourceId
      ? [
          {
            id: randomUUID(),
            organizationId,
            sourceId,
            quote: normalizeText(p.quote).slice(0, 300),
            place: p.place.slice(0, 200),
            askedBy,
            askedAt: now,
          },
        ]
      : []
  })
  if (rows.length) await db.insert(sourceCitation).values(rows)
  return rows.length
}
