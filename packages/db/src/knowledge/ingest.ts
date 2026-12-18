import { and, asc, eq, inArray, sql } from "drizzle-orm"

import type { Db } from "../client.ts"
import {
  knowledgeChunk,
  knowledgeDocument,
  knowledgeDocumentVersion,
} from "../schema/knowledge.ts"
import {
  documentReadable,
  type KnowledgeReader,
  requireManager,
} from "./access.ts"
import type { EmbeddingProvider } from "./embeddings.ts"
import { getKnowledgeSettings } from "./settings.ts"
import { chunkText } from "./text.ts"

// Indexing: the current version of a document cut into passages, each embedded (when a provider is configured) and
// written with its full-text vector, then the document marked ready. A failure marks it failed with a reason the page can
// word, and Retry queues it again. The passages of an older version are replaced in the same transaction, so retrieval
// never sees half of one version and half of another.

/** Why indexing failed, as the page words it (Screens.N*.failure.<key>). */
export type IndexFailure = "empty" | "embeddings" | "unknown"

export type IndexResult =
  { ok: true; passages: number } | { ok: false; failure: IndexFailure }

/**
 * Indexes one document of a workspace. `organizationId` is the verified tenant the document belongs to; a document of
 * another workspace is not found. Safe to run twice: the second run replaces the passages of the first.
 */
export async function indexDocument(
  db: Db,
  organizationId: string,
  documentId: string,
  embeddings: EmbeddingProvider | null
): Promise<IndexResult | null> {
  const [doc] = await db
    .update(knowledgeDocument)
    .set({ status: "indexing", failure: null })
    .where(
      and(
        eq(knowledgeDocument.organizationId, organizationId),
        eq(knowledgeDocument.id, documentId)
      )
    )
    .returning({ version: knowledgeDocument.currentVersion })
  if (!doc) return null
  const fail = async (failure: IndexFailure): Promise<IndexResult> => {
    await db
      .update(knowledgeDocument)
      .set({ status: "failed", failure })
      .where(
        and(
          eq(knowledgeDocument.organizationId, organizationId),
          eq(knowledgeDocument.id, documentId)
        )
      )
    return { ok: false, failure }
  }
  try {
    const [version] = await db
      .select({ content: knowledgeDocumentVersion.content })
      .from(knowledgeDocumentVersion)
      .where(
        and(
          eq(knowledgeDocumentVersion.organizationId, organizationId),
          eq(knowledgeDocumentVersion.documentId, documentId),
          eq(knowledgeDocumentVersion.version, doc.version)
        )
      )
      .limit(1)
    const settings = await getKnowledgeSettings(db, organizationId)
    const passages = chunkText(
      version?.content ?? "",
      settings.chunkSize,
      settings.chunkOverlap
    )
    if (!passages.length) return await fail("empty")
    let vectors: number[][] | null = null
    if (embeddings) {
      try {
        vectors = await embeddings.embed(passages)
      } catch (error) {
        console.error("[knowledge] embedding failed", error)
        return await fail("embeddings")
      }
    }
    await db.transaction(async (tx) => {
      await tx
        .delete(knowledgeChunk)
        .where(
          and(
            eq(knowledgeChunk.organizationId, organizationId),
            eq(knowledgeChunk.documentId, documentId)
          )
        )
      await tx.insert(knowledgeChunk).values(
        passages.map((content, ordinal) => ({
          id: crypto.randomUUID(),
          organizationId,
          documentId,
          version: doc.version,
          ordinal,
          content,
          embedding: vectors?.[ordinal] ?? null,
          embeddingModel: vectors ? embeddings!.model : null,
        }))
      )
      await tx
        .update(knowledgeDocument)
        .set({ status: "ready", failure: null, indexedAt: new Date() })
        .where(
          and(
            eq(knowledgeDocument.organizationId, organizationId),
            eq(knowledgeDocument.id, documentId),
            // A newer version that arrived meanwhile stays queued for its own run.
            eq(knowledgeDocument.currentVersion, doc.version)
          )
        )
    })
    return { ok: true, passages: passages.length }
  } catch (error) {
    console.error("[knowledge] indexing failed", error)
    return await fail("unknown")
  }
}

/** Indexes the workspace's queued documents, oldest first, up to `limit`. Returns how many it ran. */
export async function indexQueued(
  db: Db,
  organizationId: string,
  embeddings: EmbeddingProvider | null,
  limit = 10
): Promise<number> {
  const queued = await db
    .select({ id: knowledgeDocument.id })
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, organizationId),
        eq(knowledgeDocument.status, "queued")
      )
    )
    .orderBy(asc(knowledgeDocument.updatedAt))
    .limit(limit)
  for (const { id } of queued)
    await indexDocument(db, organizationId, id, embeddings)
  return queued.length
}

/** Queues a document the reader may open for indexing again (Retry on a failed one). */
export async function queueDocument(
  db: Db,
  reader: KnowledgeReader,
  id: string
): Promise<boolean> {
  const done = await db
    .update(knowledgeDocument)
    .set({ status: "queued", failure: null })
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        eq(knowledgeDocument.id, id),
        documentReadable(reader)
      )
    )
    .returning({ id: knowledgeDocument.id })
  return done.length > 0
}

/**
 * Queues every document of the workspace again (N5 "Re-index all", N9 after a change of chunking or model). Owners and
 * admins only.
 */
export async function queueAllDocuments(
  db: Db,
  reader: KnowledgeReader,
  only?: ("ready" | "failed")[]
): Promise<number> {
  requireManager(reader)
  const done = await db
    .update(knowledgeDocument)
    .set({ status: "queued", failure: null })
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        only?.length
          ? inArray(knowledgeDocument.status, only)
          : sql`${knowledgeDocument.status} <> 'indexing'`
      )
    )
    .returning({ id: knowledgeDocument.id })
  return done.length
}
