import "server-only"

import {
  embeddingsConfig,
  embeddingsFromEnv,
  getAccess,
  getDb,
  getDocument,
  getKnowledgeSettings,
  indexingCounts,
  isKnowledgeManager,
  listDocuments,
  listDocumentTags,
  listFolders,
  pageReadable,
  schema,
  searchKnowledge,
  type AccessTarget,
  type DocumentStatus,
  type KnowledgeReader,
} from "@eve-super-agent/db"
import { and, asc, eq, sql } from "drizzle-orm"

import { getSessionTenant } from "@/lib/session"

// What the knowledge pages read (N1 to N9), for the workspace the session is active in and the person reading, through
// the same functions the agent's tools will use: every list, search and page is already narrowed to what this reader
// may open.

export async function getReader(): Promise<KnowledgeReader> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  return {
    organizationId: tenant.organizationId,
    userId: tenant.userId,
    role: tenant.role,
  }
}

export const DOCUMENT_STATES: readonly DocumentStatus[] = [
  "queued",
  "indexing",
  "ready",
  "failed",
]

export type DocumentsQuery = {
  folder?: string
  q?: string
  tag?: string
  state?: DocumentStatus
}

export async function getDocumentsPage(query: DocumentsQuery) {
  const reader = await getReader()
  const db = getDb()
  const filtered = !!(query.q || query.tag || query.state)
  const [folders, documents, tags, all] = await Promise.all([
    listFolders(db, reader),
    listDocuments(db, reader, {
      folderId: query.folder || undefined,
      query: query.q,
      tag: query.tag,
      status: query.state,
    }),
    listDocumentTags(db, reader),
    listDocuments(db, reader),
  ])
  return {
    folders,
    documents,
    tags,
    total: all.length,
    filtered,
    manager: isKnowledgeManager(reader),
  }
}

/** The wiki pages written from a document, that the reader may open. */
async function pagesFrom(reader: KnowledgeReader, documentId: string) {
  return getDb()
    .select({ slug: schema.wikiPage.slug, title: schema.wikiPage.title })
    .from(schema.wikiPageSource)
    .innerJoin(
      schema.wikiPage,
      eq(schema.wikiPage.id, schema.wikiPageSource.pageId)
    )
    .where(
      and(
        eq(schema.wikiPageSource.organizationId, reader.organizationId),
        eq(schema.wikiPageSource.documentId, documentId),
        eq(schema.wikiPage.organizationId, reader.organizationId),
        pageReadable(reader)
      )
    )
    .orderBy(asc(sql`lower(${schema.wikiPage.title})`))
}

export async function getDocumentPage(id: string) {
  const reader = await getReader()
  const db = getDb()
  const document = await getDocument(db, reader, id)
  if (!document) return null
  return {
    document,
    pages: await pagesFrom(reader, id),
    folders: await listFolders(db, reader),
    manager: isKnowledgeManager(reader),
  }
}

/** The people of the workspace, for the access dialog (owners and admins only). */
export async function getWorkspacePeople(reader: KnowledgeReader) {
  return getDb()
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      role: schema.member.role,
    })
    .from(schema.member)
    .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
    .where(eq(schema.member.organizationId, reader.organizationId))
    .orderBy(asc(schema.user.name))
}

export async function getAccessDialog(target: AccessTarget) {
  const reader = await getReader()
  if (!isKnowledgeManager(reader)) return null
  const [access, people] = await Promise.all([
    getAccess(getDb(), reader, target),
    getWorkspacePeople(reader),
  ])
  if (!access) return null
  return {
    visibility: access.visibility,
    granted: access.people.map((p) => p.id),
    people: people
      .filter((p) => !isKnowledgeManager(p))
      .map(({ id, name, email }) => ({ id, name, email })),
  }
}

/** What the environment configures for embeddings, without secrets. */
export function getEmbeddingsInfo() {
  return embeddingsConfig()
}

export async function getIndexingPage() {
  const reader = await getReader()
  if (!isKnowledgeManager(reader)) return null
  const db = getDb()
  const [counts, documents, passages] = await Promise.all([
    indexingCounts(db, reader),
    listDocuments(db, reader),
    db
      .select({
        documentId: schema.knowledgeChunk.documentId,
        n: sql<number>`count(*)::int`,
      })
      .from(schema.knowledgeChunk)
      .where(eq(schema.knowledgeChunk.organizationId, reader.organizationId))
      .groupBy(schema.knowledgeChunk.documentId),
  ])
  const byDocument = new Map(passages.map((p) => [p.documentId, p.n]))
  // The ones that need a look first: failed, then indexing, then queued, then ready by the latest indexed.
  const order = { failed: 0, indexing: 1, queued: 2, ready: 3 } as const
  return {
    counts,
    documents: documents
      .map((d) => ({ ...d, passages: byDocument.get(d.id) ?? 0 }))
      .sort(
        (a, b) =>
          order[a.status] - order[b.status] ||
          (b.indexedAt?.getTime() ?? 0) - (a.indexedAt?.getTime() ?? 0)
      ),
    embeddings: getEmbeddingsInfo(),
  }
}

export async function askKnowledge(question: string) {
  const reader = await getReader()
  return searchKnowledge(getDb(), reader, question, embeddingsFromEnv(), {
    limit: 6,
  })
}

export async function getKnowledgeSettingsPage() {
  const reader = await getReader()
  if (!isKnowledgeManager(reader)) return null
  const db = getDb()
  const [settings, documents] = await Promise.all([
    getKnowledgeSettings(db, reader.organizationId),
    listDocuments(db, reader),
  ])
  return {
    settings,
    uploads: documents.length,
    embeddings: getEmbeddingsInfo(),
  }
}
