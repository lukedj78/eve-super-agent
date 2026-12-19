import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm"

import type { Db } from "../client.ts"
import { member, user } from "../schema/auth.ts"
import {
  type DocumentStatus,
  knowledgeChunk,
  knowledgeDocument,
  knowledgeDocumentVersion,
  knowledgeFolder,
  knowledgeGrant,
  type KnowledgeVisibility,
  wikiPage,
} from "../schema/knowledge.ts"
import {
  documentReadable,
  folderReadable,
  isKnowledgeManager,
  KnowledgeInputError,
  type KnowledgeReader,
  requireManager,
} from "./access.ts"
import { getKnowledgeSettings } from "./settings.ts"
import { MAX_DOCUMENT_BYTES, normalizeText } from "./text.ts"

// Folders, documents and their versions (N1 to N5), for the pages and, later, the agent's tools. Every function takes the
// reader route auth verified and narrows every query to their workspace and to what they may open: a document of
// another workspace, or one they may not open, is not found, whatever its id.

export const TITLE_MAX_LENGTH = 200
export const FOLDER_NAME_MAX_LENGTH = 60
export const TAG_MAX_LENGTH = 32
export const MAX_TAGS = 12

export type FolderRecord = {
  id: string
  name: string
  visibility: KnowledgeVisibility
  /** Documents in it the reader may open. */
  documents: number
}

export type DocumentRecord = {
  id: string
  title: string
  kind: "file" | "link" | "text"
  folder: { id: string; name: string } | null
  tags: string[]
  visibility: KnowledgeVisibility
  status: DocumentStatus
  failure: string | null
  currentVersion: number
  sourceUrl: string | null
  createdAt: Date
  updatedAt: Date
  indexedAt: Date | null
}

export type DocumentVersionRecord = {
  version: number
  fileName: string | null
  byteSize: number
  note: string | null
  author: string | null
  createdAt: Date
}

export type DocumentDetail = DocumentRecord & {
  content: string
  versions: DocumentVersionRecord[]
  passages: number
}

export type DocumentFilter = {
  folderId?: string | null
  tag?: string
  status?: DocumentStatus
  /** Words in the title. */
  query?: string
}

const newId = () => crypto.randomUUID()

function cleanTitle(title: string) {
  const clean = title.replace(/\s+/g, " ").trim()
  if (!clean || clean.length > TITLE_MAX_LENGTH)
    throw new KnowledgeInputError("title")
  return clean
}

export function cleanTags(tags: string[]): string[] {
  const out = [
    ...new Set(
      tags
        .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-"))
        .filter(Boolean)
    ),
  ]
  if (out.length > MAX_TAGS || out.some((t) => t.length > TAG_MAX_LENGTH))
    throw new KnowledgeInputError("tags")
  return out
}

function cleanVisibility(value: string): KnowledgeVisibility {
  if (value !== "workspace" && value !== "restricted")
    throw new KnowledgeInputError("visibility")
  return value
}

/** Folders the reader may open, by name, with how many of their documents the reader may open. */
export async function listFolders(
  db: Db,
  reader: KnowledgeReader
): Promise<FolderRecord[]> {
  const rows = await db
    .select({
      id: knowledgeFolder.id,
      name: knowledgeFolder.name,
      visibility: knowledgeFolder.visibility,
    })
    .from(knowledgeFolder)
    .where(
      and(
        eq(knowledgeFolder.organizationId, reader.organizationId),
        folderReadable(reader)
      )
    )
    .orderBy(sql`lower(${knowledgeFolder.name})`)
  if (!rows.length) return []
  const counts = await db
    .select({
      folderId: knowledgeDocument.folderId,
      count: sql<number>`count(*)::int`,
    })
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        documentReadable(reader)
      )
    )
    .groupBy(knowledgeDocument.folderId)
  const byFolder = new Map(counts.map((c) => [c.folderId, c.count]))
  return rows.map((row) => ({ ...row, documents: byFolder.get(row.id) ?? 0 }))
}

/** A folder the reader may open, or null. */
async function readableFolder(
  db: Db,
  reader: KnowledgeReader,
  folderId: string
) {
  const [row] = await db
    .select({ id: knowledgeFolder.id, name: knowledgeFolder.name })
    .from(knowledgeFolder)
    .where(
      and(
        eq(knowledgeFolder.organizationId, reader.organizationId),
        eq(knowledgeFolder.id, folderId),
        folderReadable(reader)
      )
    )
    .limit(1)
  return row ?? null
}

export async function createFolder(
  db: Db,
  reader: KnowledgeReader,
  input: { name: string; visibility?: KnowledgeVisibility }
): Promise<FolderRecord> {
  const name = input.name.replace(/\s+/g, " ").trim()
  if (!name || name.length > FOLDER_NAME_MAX_LENGTH)
    throw new KnowledgeInputError("folderName")
  const visibility = cleanVisibility(input.visibility ?? "workspace")
  const id = newId()
  try {
    await db.insert(knowledgeFolder).values({
      id,
      organizationId: reader.organizationId,
      name,
      visibility,
      createdBy: reader.userId,
    })
  } catch (error) {
    if (
      String((error as { cause?: unknown }).cause ?? error).includes(
        "knowledge_folder_name_idx"
      )
    )
      throw new KnowledgeInputError("folderExists")
    throw error
  }
  // Whoever makes a restricted folder keeps access to it.
  if (visibility === "restricted" && !isKnowledgeManager(reader))
    await db.insert(knowledgeGrant).values({
      id: newId(),
      organizationId: reader.organizationId,
      userId: reader.userId,
      folderId: id,
    })
  return { id, name, visibility, documents: 0 }
}

/** Deletes an empty folder. A folder with documents is refused with `folderNotEmpty`. */
export async function deleteFolder(
  db: Db,
  reader: KnowledgeReader,
  folderId: string
): Promise<boolean> {
  requireManager(reader)
  const [inside] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        eq(knowledgeDocument.folderId, folderId)
      )
    )
  if ((inside?.n ?? 0) > 0) throw new KnowledgeInputError("folderNotEmpty")
  const gone = await db
    .delete(knowledgeFolder)
    .where(
      and(
        eq(knowledgeFolder.organizationId, reader.organizationId),
        eq(knowledgeFolder.id, folderId)
      )
    )
    .returning({ id: knowledgeFolder.id })
  return gone.length > 0
}

// Drizzle writes a select list of one table without table names, so the subquery names the outer row in full.
const folderName = sql<
  string | null
>`(select f.name from ${knowledgeFolder} f where f.id = "knowledge_document"."folder_id")`

const documentColumns = {
  id: knowledgeDocument.id,
  title: knowledgeDocument.title,
  kind: knowledgeDocument.kind,
  folderId: knowledgeDocument.folderId,
  folderName,
  tags: knowledgeDocument.tags,
  visibility: knowledgeDocument.visibility,
  status: knowledgeDocument.status,
  failure: knowledgeDocument.failure,
  currentVersion: knowledgeDocument.currentVersion,
  sourceUrl: knowledgeDocument.sourceUrl,
  createdAt: knowledgeDocument.createdAt,
  updatedAt: knowledgeDocument.updatedAt,
  indexedAt: knowledgeDocument.indexedAt,
}

type DocumentRow = Omit<DocumentRecord, "folder"> & {
  folderId: string | null
  folderName: string | null
}

function documentRecord(row: DocumentRow): DocumentRecord {
  const { folderId, folderName: name, ...rest } = row
  return {
    ...rest,
    folder: folderId && name ? { id: folderId, name } : null,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
    indexedAt: row.indexedAt ? new Date(row.indexedAt) : null,
  }
}

/** The documents the reader may open, the latest changed first. */
export async function listDocuments(
  db: Db,
  reader: KnowledgeReader,
  filter: DocumentFilter = {}
): Promise<DocumentRecord[]> {
  const where = [
    eq(knowledgeDocument.organizationId, reader.organizationId),
    documentReadable(reader),
  ]
  if (filter.folderId !== undefined)
    where.push(
      filter.folderId === null
        ? sql`${knowledgeDocument.folderId} is null`
        : eq(knowledgeDocument.folderId, filter.folderId)
    )
  if (filter.tag)
    where.push(sql`${filter.tag} = any(${knowledgeDocument.tags})`)
  if (filter.status) where.push(eq(knowledgeDocument.status, filter.status))
  if (filter.query?.trim())
    where.push(
      sql`${knowledgeDocument.title} ilike ${`%${filter.query.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`}`
    )
  const rows = await db
    .select(documentColumns)
    .from(knowledgeDocument)
    .where(and(...where))
    .orderBy(desc(knowledgeDocument.updatedAt), asc(knowledgeDocument.id))
  return (rows as DocumentRow[]).map(documentRecord)
}

/** Every tag on a document the reader may open, alphabetically. */
export async function listDocumentTags(
  db: Db,
  reader: KnowledgeReader
): Promise<string[]> {
  const rows = await db
    .selectDistinct({ tag: sql<string>`unnest(${knowledgeDocument.tags})` })
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        documentReadable(reader)
      )
    )
  return rows.map((r) => r.tag).sort()
}

/** One document the reader may open, with its text, its versions and how many passages it has; or null. */
export async function getDocument(
  db: Db,
  reader: KnowledgeReader,
  id: string
): Promise<DocumentDetail | null> {
  const [row] = await db
    .select(documentColumns)
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        eq(knowledgeDocument.id, id),
        documentReadable(reader)
      )
    )
    .limit(1)
  if (!row) return null
  const doc = documentRecord(row as DocumentRow)
  const [versions, [passages]] = await Promise.all([
    db
      .select({
        version: knowledgeDocumentVersion.version,
        fileName: knowledgeDocumentVersion.fileName,
        byteSize: knowledgeDocumentVersion.byteSize,
        note: knowledgeDocumentVersion.note,
        content: knowledgeDocumentVersion.content,
        author: user.name,
        createdAt: knowledgeDocumentVersion.createdAt,
      })
      .from(knowledgeDocumentVersion)
      .leftJoin(user, eq(user.id, knowledgeDocumentVersion.createdBy))
      .where(
        and(
          eq(knowledgeDocumentVersion.organizationId, reader.organizationId),
          eq(knowledgeDocumentVersion.documentId, id)
        )
      )
      .orderBy(desc(knowledgeDocumentVersion.version)),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(knowledgeChunk)
      .where(
        and(
          eq(knowledgeChunk.organizationId, reader.organizationId),
          eq(knowledgeChunk.documentId, id)
        )
      ),
  ])
  const current = versions.find((v) => v.version === doc.currentVersion)
  return {
    ...doc,
    content: current?.content ?? "",
    versions: versions.map(({ content: _content, ...v }) => ({
      ...v,
      createdAt: new Date(v.createdAt),
    })),
    passages: passages?.n ?? 0,
  }
}

export type NewDocument = {
  title: string
  kind: "file" | "link" | "text"
  /** The text already read from the file, the page or the paste. */
  content: string
  fileName?: string | null
  mimeType?: string | null
  /** The original size in bytes; the text's own size when omitted. */
  byteSize?: number
  sourceUrl?: string | null
  /** The company source it is a page of (F6). */
  sourceId?: string | null
  folderId?: string | null
  tags?: string[]
  visibility?: KnowledgeVisibility
}

/** Adds a document, queued for indexing. Index it with `indexDocument` (ingest.ts). */
export async function addDocument(
  db: Db,
  reader: KnowledgeReader,
  input: NewDocument
): Promise<DocumentRecord> {
  const title = cleanTitle(input.title)
  const content = normalizeText(input.content)
  if (!content) throw new KnowledgeInputError("empty")
  const byteSize = input.byteSize ?? new TextEncoder().encode(content).length
  if (byteSize > MAX_DOCUMENT_BYTES) throw new KnowledgeInputError("tooLarge")
  if (input.kind === "link") {
    const url = input.sourceUrl ? safeUrl(input.sourceUrl) : null
    if (!url) throw new KnowledgeInputError("url")
    input = { ...input, sourceUrl: url }
  }
  let folder: { id: string; name: string } | null = null
  if (input.folderId) {
    folder = await readableFolder(db, reader, input.folderId)
    if (!folder) throw new KnowledgeInputError("folder")
  }
  const tags = cleanTags(input.tags ?? [])
  const visibility = cleanVisibility(input.visibility ?? "workspace")
  const id = newId()
  await db.transaction(async (tx) => {
    await tx.insert(knowledgeDocument).values({
      id,
      organizationId: reader.organizationId,
      folderId: folder?.id ?? null,
      title,
      kind: input.kind,
      sourceUrl: input.kind === "link" ? input.sourceUrl : null,
      sourceId: input.sourceId ?? null,
      tags,
      visibility,
      status: "queued",
      currentVersion: 1,
      createdBy: reader.userId,
    })
    await tx.insert(knowledgeDocumentVersion).values({
      id: newId(),
      organizationId: reader.organizationId,
      documentId: id,
      version: 1,
      fileName: input.fileName ?? null,
      mimeType: input.mimeType ?? null,
      byteSize,
      content,
      createdBy: reader.userId,
    })
    if (visibility === "restricted" && !isKnowledgeManager(reader))
      await tx.insert(knowledgeGrant).values({
        id: newId(),
        organizationId: reader.organizationId,
        userId: reader.userId,
        documentId: id,
      })
  })
  return (await listDocuments(db, reader)).find((d) => d.id === id)!
}

/** An http(s) address, or null. */
export function safeUrl(value: string): string | null {
  try {
    const url = new URL(value.trim())
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null
  } catch {
    return null
  }
}

async function readableDocumentRow(
  db: Db,
  reader: KnowledgeReader,
  id: string
) {
  const [row] = await db
    .select({
      id: knowledgeDocument.id,
      currentVersion: knowledgeDocument.currentVersion,
    })
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        eq(knowledgeDocument.id, id),
        documentReadable(reader)
      )
    )
    .limit(1)
  return row ?? null
}

/** A new version of a document (new text), queued for indexing; older versions beyond the workspace's limit go. */
export async function addDocumentVersion(
  db: Db,
  reader: KnowledgeReader,
  id: string,
  input: {
    content: string
    fileName?: string | null
    mimeType?: string | null
    byteSize?: number
    note?: string | null
  }
): Promise<number | null> {
  const doc = await readableDocumentRow(db, reader, id)
  if (!doc) return null
  const content = normalizeText(input.content)
  if (!content) throw new KnowledgeInputError("empty")
  const byteSize = input.byteSize ?? new TextEncoder().encode(content).length
  if (byteSize > MAX_DOCUMENT_BYTES) throw new KnowledgeInputError("tooLarge")
  const settings = await getKnowledgeSettings(db, reader.organizationId)
  const version = await db.transaction(async (tx) => {
    const [top] = await tx
      .select({
        max: sql<number>`coalesce(max(${knowledgeDocumentVersion.version}), 0)::int`,
      })
      .from(knowledgeDocumentVersion)
      .where(eq(knowledgeDocumentVersion.documentId, id))
    const next = (top?.max ?? 0) + 1
    await tx.insert(knowledgeDocumentVersion).values({
      id: newId(),
      organizationId: reader.organizationId,
      documentId: id,
      version: next,
      fileName: input.fileName ?? null,
      mimeType: input.mimeType ?? null,
      byteSize,
      content,
      note: input.note?.trim() || null,
      createdBy: reader.userId,
    })
    await tx
      .update(knowledgeDocument)
      .set({ currentVersion: next, status: "queued", failure: null })
      .where(
        and(
          eq(knowledgeDocument.organizationId, reader.organizationId),
          eq(knowledgeDocument.id, id)
        )
      )
    await tx
      .delete(knowledgeDocumentVersion)
      .where(
        and(
          eq(knowledgeDocumentVersion.documentId, id),
          lt(knowledgeDocumentVersion.version, next - settings.keepVersions + 1)
        )
      )
    return next
  })
  return version
}

/** Makes an old version current again, as a new version with its words ("Restored from version 2"). */
export async function restoreDocumentVersion(
  db: Db,
  reader: KnowledgeReader,
  id: string,
  version: number
): Promise<number | null> {
  const doc = await readableDocumentRow(db, reader, id)
  if (!doc) return null
  const [old] = await db
    .select()
    .from(knowledgeDocumentVersion)
    .where(
      and(
        eq(knowledgeDocumentVersion.organizationId, reader.organizationId),
        eq(knowledgeDocumentVersion.documentId, id),
        eq(knowledgeDocumentVersion.version, version)
      )
    )
    .limit(1)
  if (!old) throw new KnowledgeInputError("version")
  if (old.version === doc.currentVersion) return old.version
  return addDocumentVersion(db, reader, id, {
    content: old.content,
    fileName: old.fileName,
    mimeType: old.mimeType,
    byteSize: old.byteSize,
    note: `restored:${old.version}`,
  })
}

/** Changes a document's title, folder or tags. */
export async function updateDocument(
  db: Db,
  reader: KnowledgeReader,
  id: string,
  input: { title?: string; folderId?: string | null; tags?: string[] }
): Promise<boolean> {
  if (!(await readableDocumentRow(db, reader, id))) return false
  const set: Partial<typeof knowledgeDocument.$inferInsert> = {}
  if (input.title !== undefined) set.title = cleanTitle(input.title)
  if (input.tags !== undefined) set.tags = cleanTags(input.tags)
  if (input.folderId !== undefined) {
    if (input.folderId === null) set.folderId = null
    else {
      const folder = await readableFolder(db, reader, input.folderId)
      if (!folder) throw new KnowledgeInputError("folder")
      set.folderId = folder.id
    }
  }
  if (!Object.keys(set).length) return true
  await db
    .update(knowledgeDocument)
    .set(set)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        eq(knowledgeDocument.id, id)
      )
    )
  return true
}

/** Deletes a document with every version, passage and embedding of it. */
export async function deleteDocument(
  db: Db,
  reader: KnowledgeReader,
  id: string
): Promise<boolean> {
  if (!(await readableDocumentRow(db, reader, id))) return false
  const gone = await db
    .delete(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        eq(knowledgeDocument.id, id)
      )
    )
    .returning({ id: knowledgeDocument.id })
  return gone.length > 0
}

// --- Access (N4): owners and admins only ---------------------------------------------------------------------------

export type AccessTarget =
  { folderId: string } | { documentId: string } | { pageId: string }

export type AccessRecord = {
  visibility: KnowledgeVisibility
  /** The people granted it, besides owners and admins. */
  people: { id: string; name: string; email: string }[]
}

function targetColumn(target: AccessTarget) {
  if ("folderId" in target)
    return { column: knowledgeGrant.folderId, id: target.folderId }
  if ("documentId" in target)
    return { column: knowledgeGrant.documentId, id: target.documentId }
  return { column: knowledgeGrant.pageId, id: target.pageId }
}

async function targetVisibility(
  db: Db,
  organizationId: string,
  target: AccessTarget
): Promise<KnowledgeVisibility | null> {
  const table =
    "folderId" in target
      ? knowledgeFolder
      : "documentId" in target
        ? knowledgeDocument
        : wikiPage
  const { id } = targetColumn(target)
  const [row] = await db
    .select({ visibility: table.visibility })
    .from(table)
    .where(and(eq(table.organizationId, organizationId), eq(table.id, id)))
    .limit(1)
  return row?.visibility ?? null
}

export async function getAccess(
  db: Db,
  reader: KnowledgeReader,
  target: AccessTarget
): Promise<AccessRecord | null> {
  requireManager(reader)
  const visibility = await targetVisibility(db, reader.organizationId, target)
  if (!visibility) return null
  const { column, id } = targetColumn(target)
  const people = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(knowledgeGrant)
    .innerJoin(user, eq(user.id, knowledgeGrant.userId))
    .where(
      and(
        eq(knowledgeGrant.organizationId, reader.organizationId),
        eq(column, id)
      )
    )
    .orderBy(asc(user.name))
  return { visibility, people }
}

/**
 * Sets who may open a folder, a document or a page: the whole workspace, or only owners, admins and the people named.
 * Only members of this workspace can be named: anyone else is refused with `person`.
 */
export async function setAccess(
  db: Db,
  reader: KnowledgeReader,
  target: AccessTarget,
  input: { visibility: KnowledgeVisibility; userIds: string[] }
): Promise<boolean> {
  requireManager(reader)
  const visibility = cleanVisibility(input.visibility)
  if (!(await targetVisibility(db, reader.organizationId, target))) return false
  const userIds = [...new Set(input.userIds)]
  if (userIds.length) {
    const members = await db
      .select({ userId: member.userId })
      .from(member)
      .where(
        and(
          eq(member.organizationId, reader.organizationId),
          inArray(member.userId, userIds)
        )
      )
    if (members.length !== userIds.length)
      throw new KnowledgeInputError("person")
  }
  const { column, id } = targetColumn(target)
  await db.transaction(async (tx) => {
    const table =
      "folderId" in target
        ? knowledgeFolder
        : "documentId" in target
          ? knowledgeDocument
          : wikiPage
    await tx
      .update(table)
      .set({ visibility })
      .where(
        and(eq(table.organizationId, reader.organizationId), eq(table.id, id))
      )
    await tx
      .delete(knowledgeGrant)
      .where(
        and(
          eq(knowledgeGrant.organizationId, reader.organizationId),
          eq(column, id)
        )
      )
    if (userIds.length)
      await tx.insert(knowledgeGrant).values(
        userIds.map((userId) => ({
          id: newId(),
          organizationId: reader.organizationId,
          userId,
          ...("folderId" in target
            ? { folderId: id }
            : "documentId" in target
              ? { documentId: id }
              : { pageId: id }),
        }))
      )
  })
  return true
}

// --- Indexing queue (N5) -------------------------------------------------------------------------------------------

export type QueueCounts = Record<DocumentStatus, number>

/** How many documents of the workspace are in each state. For owners and admins: it counts every document. */
export async function indexingCounts(
  db: Db,
  reader: KnowledgeReader
): Promise<QueueCounts> {
  requireManager(reader)
  const rows = await db
    .select({
      status: knowledgeDocument.status,
      n: sql<number>`count(*)::int`,
    })
    .from(knowledgeDocument)
    .where(eq(knowledgeDocument.organizationId, reader.organizationId))
    .groupBy(knowledgeDocument.status)
  const counts: QueueCounts = { queued: 0, indexing: 0, ready: 0, failed: 0 }
  for (const row of rows) counts[row.status] = row.n
  return counts
}
