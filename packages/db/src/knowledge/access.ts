import { type SQL, sql } from "drizzle-orm"

import {
  knowledgeDocument,
  knowledgeFolder,
  knowledgeGrant,
  wikiPage,
} from "../schema/knowledge.ts"

// Who may open what in the knowledge platform. Two walls, in this order:
//   1. the workspace: every query is narrowed to the tenant that route auth verified (`reader.organizationId`, never an id
//      from a prompt, a tool argument or the page);
//   2. the reader: owners and admins open everything in their workspace; anyone else opens what is visible to the whole
//      workspace, or restricted with a grant to them. A document in a restricted folder needs the folder too.
// The rules are SQL, so a list, a search, a vector query, a backlink and the graph all filter in the same `where`, before
// anything leaves the database. Nothing here trusts a title or an id the caller already holds.

/** The person reading or writing, as route auth verified them. */
export type KnowledgeReader = {
  organizationId: string
  userId: string
  /** owner, admin or member (Better Auth may join several with commas). */
  role: string
  /**
   * When Eve reads for this person: their data role (H12) for documents and wiki, on top of the rules above. `own`
   * keeps only what the person added; `none` keeps nothing. Left out for a person reading on the Knowledge pages.
   */
  dataRole?: {
    documents: "read" | "own" | "none"
    wiki: "read" | "own" | "none"
  }
}

/** Owners and admins see and manage everything in their workspace's knowledge. */
export function isKnowledgeManager(reader: Pick<KnowledgeReader, "role">) {
  return reader.role
    .split(",")
    .map((role) => role.trim())
    .some((role) => role === "owner" || role === "admin")
}

// Every column below is written with its table's name in full: Drizzle leaves table names out of the select list of a
// one-table query, and a predicate used there must still name the outer row, not a column of the same name inside a
// subquery.
const raw = (name: string) => sql.raw(name)
const FOLDER = {
  id: raw(`"knowledge_folder"."id"`),
  visibility: raw(`"knowledge_folder"."visibility"`),
}
const DOCUMENT = {
  id: raw(`"knowledge_document"."id"`),
  visibility: raw(`"knowledge_document"."visibility"`),
  folderId: raw(`"knowledge_document"."folder_id"`),
  organizationId: raw(`"knowledge_document"."organization_id"`),
  createdBy: raw(`"knowledge_document"."created_by"`),
}
const PAGE = {
  id: raw(`"wiki_page"."id"`),
  visibility: raw(`"wiki_page"."visibility"`),
  organizationId: raw(`"wiki_page"."organization_id"`),
  createdBy: raw(`"wiki_page"."created_by"`),
}

const granted = (reader: KnowledgeReader, target: SQL) =>
  sql`exists (select 1 from ${knowledgeGrant} g where g.organization_id = ${reader.organizationId} and g.user_id = ${reader.userId} and ${target})`

/** What a data role (H12) leaves of a source: everything, what the reader added, or nothing. */
function roleLimit(
  level: "read" | "own" | "none" | undefined,
  createdBy: SQL,
  reader: KnowledgeReader
): SQL {
  if (level === "none") return sql`false`
  if (level === "own") return sql`(${createdBy} = ${reader.userId})`
  return sql`true`
}

/** The folder row in scope may be opened by the reader. */
export function folderReadable(reader: KnowledgeReader): SQL {
  if (isKnowledgeManager(reader)) return sql`true`
  return sql`(${FOLDER.visibility} = 'workspace' or ${granted(reader, sql`g.folder_id = ${FOLDER.id}`)})`
}

/** The document row in scope may be opened by the reader: the document, and its folder if it has one. */
export function documentReadable(reader: KnowledgeReader): SQL {
  const role = roleLimit(reader.dataRole?.documents, DOCUMENT.createdBy, reader)
  if (isKnowledgeManager(reader)) return role
  return sql`(${role} and ((${DOCUMENT.visibility} = 'workspace' or ${granted(
    reader,
    sql`g.document_id = ${DOCUMENT.id}`
  )}) and (${DOCUMENT.folderId} is null or exists (select 1 from ${knowledgeFolder} f where f.id = ${DOCUMENT.folderId} and f.organization_id = ${reader.organizationId} and (f.visibility = 'workspace' or ${granted(
    reader,
    sql`g.folder_id = f.id`
  )})))))`
}

/** The wiki page row in scope may be opened by the reader. */
export function pageReadable(reader: KnowledgeReader): SQL {
  const role = roleLimit(reader.dataRole?.wiki, PAGE.createdBy, reader)
  if (isKnowledgeManager(reader)) return role
  return sql`(${role} and (${PAGE.visibility} = 'workspace' or ${granted(reader, sql`g.page_id = ${PAGE.id}`)}))`
}

/**
 * The ids of the documents the reader may open, as a subquery: for a query whose rows are not documents (passages,
 * page sources) and that must keep only those of readable documents.
 */
export function readableDocumentIds(reader: KnowledgeReader): SQL {
  return sql`(select ${DOCUMENT.id} from ${knowledgeDocument} where ${DOCUMENT.organizationId} = ${reader.organizationId} and ${documentReadable(reader)})`
}

/** The ids of the wiki pages the reader may open, as a subquery. */
export function readablePageIds(reader: KnowledgeReader): SQL {
  return sql`(select ${PAGE.id} from ${wikiPage} where ${PAGE.organizationId} = ${reader.organizationId} and ${pageReadable(reader)})`
}

/** A write the knowledge platform refuses, named so the caller can say why in its own words. */
export class KnowledgeInputError extends Error {
  readonly code: string
  constructor(code: string) {
    super(`Invalid knowledge input: ${code}`)
    this.name = "KnowledgeInputError"
    this.code = code
  }
}

/** The reader may not do this (a member managing access, reading settings meant for admins). */
export class KnowledgeAccessError extends Error {
  constructor() {
    super("Not allowed")
    this.name = "KnowledgeAccessError"
  }
}

export function requireManager(reader: KnowledgeReader) {
  if (!isKnowledgeManager(reader)) throw new KnowledgeAccessError()
}
