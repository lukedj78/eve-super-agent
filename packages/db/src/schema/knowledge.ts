import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  customType,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"
import { knowledgeSource } from "./sources.ts"

/**
 * The knowledge platform (US-22, screens N1 to N11): documents in folders, their versions, the passages (chunks) the
 * agent retrieves with their embeddings, and the wiki the agent drafts from them. Every row carries its workspace
 * (`organization_id`) and every read goes through `knowledge/*.ts`, which narrows it to the tenant route auth verified
 * and then to what the reader may open (`knowledge/access.ts`). pgvector lives in the same Neon database, so the tenant
 * filter of a vector search is the same `where` as everywhere else: no separate vector service.
 */

/** The width of a stored embedding. Every provider is asked for this many dimensions (`knowledge/embeddings.ts`). */
export const EMBEDDING_DIMENSIONS = 1024

/** Postgres full-text vector, for the keyword half of hybrid search. Written by the database, never by the app. */
const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
})

/** Who may open a folder, a document or a wiki page: everyone in the workspace, or only the people granted it. */
export type KnowledgeVisibility = "workspace" | "restricted"

/** Where a document is in indexing. */
export type DocumentStatus = "queued" | "indexing" | "ready" | "failed"

export const knowledgeFolder = pgTable(
  "knowledge_folder",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** `restricted`: only owners, admins and the people in `knowledge_grant` see the folder and what is in it. */
    visibility: text("visibility")
      .$type<KnowledgeVisibility>()
      .default("workspace")
      .notNull(),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("knowledge_folder_name_idx").on(
      table.organizationId,
      sql`lower(${table.name})`
    ),
    check(
      "knowledge_folder_visibility_check",
      sql`${table.visibility} in ('workspace', 'restricted')`
    ),
  ]
)

export const knowledgeDocument = pgTable(
  "knowledge_document",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Null: at the top, outside any folder. A folder with documents in it cannot be deleted. */
    folderId: text("folder_id").references(() => knowledgeFolder.id, {
      onDelete: "restrict",
    }),
    title: text("title").notNull(),
    /** How it came in: an uploaded file, a link, or pasted text. */
    kind: text("kind").$type<"file" | "link" | "text">().notNull(),
    /** The page it was read from, for a link. */
    sourceUrl: text("source_url"),
    /** The company source it was synced from (F6): it goes with the source, and its passages are cited as the source. */
    sourceId: text("source_id").references(() => knowledgeSource.id, {
      onDelete: "cascade",
    }),
    tags: text("tags")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    visibility: text("visibility")
      .$type<KnowledgeVisibility>()
      .default("workspace")
      .notNull(),
    status: text("status").$type<DocumentStatus>().default("queued").notNull(),
    /** Why indexing failed, as a key the page words itself (`unreadable`, `empty`, `embeddings`…); null otherwise. */
    failure: text("failure"),
    /** The version people see and the agent retrieves. */
    currentVersion: integer("current_version").default(1).notNull(),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    indexedAt: timestamp("indexed_at", { withTimezone: true }),
  },
  (table) => [
    index("knowledge_document_org_idx").on(
      table.organizationId,
      table.folderId,
      table.updatedAt
    ),
    check(
      "knowledge_document_kind_check",
      sql`${table.kind} in ('file', 'link', 'text')`
    ),
    check(
      "knowledge_document_visibility_check",
      sql`${table.visibility} in ('workspace', 'restricted')`
    ),
    check(
      "knowledge_document_status_check",
      sql`${table.status} in ('queued', 'indexing', 'ready', 'failed')`
    ),
  ]
)

/** Every version a document has had: its text as read, so a restore is a new version with old words. */
export const knowledgeDocumentVersion = pgTable(
  "knowledge_document_version",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    documentId: text("document_id")
      .notNull()
      .references(() => knowledgeDocument.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    /** The file's name as uploaded, or null for a link or pasted text. */
    fileName: text("file_name"),
    mimeType: text("mime_type"),
    byteSize: integer("byte_size").notNull(),
    /** The text read from the file, the page or the paste. The original bytes are not kept. */
    content: text("content").notNull(),
    /** "Restored from version 2", or what the person wrote; null: none. */
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("knowledge_document_version_idx").on(
      table.documentId,
      table.version
    ),
  ]
)

/**
 * The passages retrieval returns: the current version of a document cut into pieces, each with its embedding (null when
 * no embedding provider is configured: then retrieval is by keyword only) and its full-text vector. A new version
 * replaces them; deleting the document deletes them.
 */
export const knowledgeChunk = pgTable(
  "knowledge_chunk",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    documentId: text("document_id")
      .notNull()
      .references(() => knowledgeDocument.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    ordinal: integer("ordinal").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    /** The model that wrote the embedding, so a change of model is visible and re-indexes. */
    embeddingModel: text("embedding_model"),
    search: tsvector("search").generatedAlwaysAs(
      sql`to_tsvector('simple', content)`
    ),
  },
  (table) => [
    index("knowledge_chunk_document_idx").on(
      table.organizationId,
      table.documentId
    ),
    index("knowledge_chunk_search_idx").using("gin", table.search),
    index("knowledge_chunk_embedding_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops")
    ),
  ]
)

/** Who may open something restricted, besides owners and admins: one person, one folder, document or wiki page. */
export const knowledgeGrant = pgTable(
  "knowledge_grant",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    folderId: text("folder_id").references(() => knowledgeFolder.id, {
      onDelete: "cascade",
    }),
    documentId: text("document_id").references(() => knowledgeDocument.id, {
      onDelete: "cascade",
    }),
    pageId: text("page_id").references(() => wikiPage.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("knowledge_grant_user_idx").on(table.organizationId, table.userId),
    check(
      "knowledge_grant_target_check",
      sql`num_nonnulls(${table.folderId}, ${table.documentId}, ${table.pageId}) = 1`
    ),
  ]
)

/** A note of the wiki: markdown, linked to others by [[wikilinks]]. */
export const wikiPage = pgTable(
  "wiki_page",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** The address of the page, unique in the workspace ("refunds"). */
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    tags: text("tags")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    /** `draft` until someone publishes it; the agent never publishes. */
    status: text("status")
      .$type<"draft" | "published">()
      .default("draft")
      .notNull(),
    visibility: text("visibility")
      .$type<KnowledgeVisibility>()
      .default("workspace")
      .notNull(),
    currentVersion: integer("current_version").default(1).notNull(),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdByAgent: boolean("created_by_agent").default(false).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("wiki_page_slug_idx").on(table.organizationId, table.slug),
    uniqueIndex("wiki_page_title_idx").on(
      table.organizationId,
      sql`lower(${table.title})`
    ),
    check(
      "wiki_page_status_check",
      sql`${table.status} in ('draft', 'published')`
    ),
    check(
      "wiki_page_visibility_check",
      sql`${table.visibility} in ('workspace', 'restricted')`
    ),
  ]
)

export const wikiPageVersion = pgTable(
  "wiki_page_version",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    pageId: text("page_id")
      .notNull()
      .references(() => wikiPage.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    note: text("note"),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    byAgent: boolean("by_agent").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("wiki_page_version_idx").on(table.pageId, table.version),
  ]
)

/**
 * A [[wikilink]] as written in a page, kept on every save. `toPageId` is the page it names today, null while no page has
 * that title (a link to a note not written yet). Backlinks are this table read the other way.
 */
export const wikiLink = pgTable(
  "wiki_link",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    fromPageId: text("from_page_id")
      .notNull()
      .references(() => wikiPage.id, { onDelete: "cascade" }),
    /** The title as written inside the brackets, lower case. */
    target: text("target").notNull(),
    toPageId: text("to_page_id").references(() => wikiPage.id, {
      onDelete: "set null",
    }),
    /** A few words around the first occurrence, for the backlinks panel. */
    context: text("context").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.fromPageId, table.target] }),
    index("wiki_link_to_idx").on(table.organizationId, table.toPageId),
  ]
)

/** The documents a page was written from, and the version read: a newer version of one makes the page stale. */
export const wikiPageSource = pgTable(
  "wiki_page_source",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    pageId: text("page_id")
      .notNull()
      .references(() => wikiPage.id, { onDelete: "cascade" }),
    documentId: text("document_id")
      .notNull()
      .references(() => knowledgeDocument.id, { onDelete: "cascade" }),
    documentVersion: integer("document_version").notNull(),
  },
  (table) => [primaryKey({ columns: [table.pageId, table.documentId] })]
)

/**
 * What the agent proposes and a person decides: an edit to a page, a new note, or a link. Nothing it proposes reaches a
 * published page until someone approves it.
 */
export const wikiProposal = pgTable(
  "wiki_proposal",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"edit" | "new_page" | "link">().notNull(),
    /** The page it changes or links from; null for a new note. */
    pageId: text("page_id").references(() => wikiPage.id, {
      onDelete: "cascade",
    }),
    /** The proposed title and body (an edit or a new note), or the words to link and the page they name (a link). */
    title: text("title").notNull(),
    body: text("body"),
    /** For a link: the words in the page that would become the link. */
    phrase: text("phrase"),
    reason: text("reason"),
    /** The page version the edit was made on, to warn when the page moved on since. */
    baseVersion: integer("base_version"),
    status: text("status")
      .$type<"pending" | "approved" | "rejected">()
      .default("pending")
      .notNull(),
    decidedBy: text("decided_by").references(() => user.id, {
      onDelete: "set null",
    }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("wiki_proposal_page_idx").on(
      table.organizationId,
      table.status,
      table.pageId
    ),
    check(
      "wiki_proposal_kind_check",
      sql`${table.kind} in ('edit', 'new_page', 'link')`
    ),
    check(
      "wiki_proposal_status_check",
      sql`${table.status} in ('pending', 'approved', 'rejected')`
    ),
  ]
)

/** How a workspace cuts and keeps its documents (N9). Absent: the defaults in `knowledge/settings.ts`. */
export const knowledgeSettings = pgTable("knowledge_settings", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  /** Characters per passage. */
  chunkSize: integer("chunk_size").default(1200).notNull(),
  /** Characters repeated between two passages, so a sentence cut in two is found from either side. */
  chunkOverlap: integer("chunk_overlap").default(150).notNull(),
  /** How many old versions of a document are kept; older ones are removed when a new one arrives. */
  keepVersions: integer("keep_versions").default(20).notNull(),
  /** The sources the workspace reads from besides uploads (Drive, Contentful, Sanity), switched on by an admin. */
  sources: text("sources")
    .array()
    .default(sql`'{}'::text[]`)
    .notNull(),
  updatedBy: text("updated_by").references(() => user.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})
