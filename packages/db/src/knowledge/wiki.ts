import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm"

import type { Db } from "../client.ts"
import { user } from "../schema/auth.ts"
import {
  knowledgeDocument,
  knowledgeGrant,
  type KnowledgeVisibility,
  wikiLink,
  wikiPage,
  wikiPageSource,
  wikiPageVersion,
  wikiProposal,
} from "../schema/knowledge.ts"
import {
  documentReadable,
  isKnowledgeManager,
  KnowledgeInputError,
  type KnowledgeReader,
  pageReadable,
  readableDocumentIds,
  readablePageIds,
} from "./access.ts"
import { cleanTags } from "./documents.ts"
import {
  contextAround,
  findMentions,
  linkFirstMention,
  linkTarget,
  parseWikilinks,
  slugify,
} from "./links.ts"

// The wiki (N7, N8, N10, N11): markdown notes linked by [[wikilinks]], each with versions, the documents it was written
// from, backlinks and plain mentions. People edit and publish; the agent only proposes (an edit, a new note, a link) and a
// person approves or rejects. Every read is narrowed to the workspace and to the pages the reader may open: a backlink,
// a mention, a link or a graph node from a page the reader may not open is dropped before it leaves the database, title
// and all.

export const PAGE_TITLE_MAX_LENGTH = 120
export const PAGE_BODY_MAX_LENGTH = 200_000

/** Who writes: a person, or the agent for the workspace (its changes become proposals). */
export type WikiActor = { userId: string } | { agent: true }

export type PageSummary = {
  id: string
  slug: string
  title: string
  status: "draft" | "published"
  tags: string[]
  visibility: KnowledgeVisibility
  /** A document it was written from has a newer version than the one read. */
  stale: boolean
  /** Proposals of the agent waiting for a decision on this page. */
  pending: number
  createdByAgent: boolean
  updatedAt: Date
}

export type PageLink = {
  title: string
  label: string
  /** The page it names, when there is one the reader may open; null: not written yet (or not for this reader). */
  page: { id: string; slug: string; title: string } | null
}

export type Backlink = {
  id: string
  slug: string
  title: string
  /** Words around the link in the linking page. */
  context: string
}

export type Mention = Backlink

export type PageSource = {
  documentId: string
  title: string
  /** The version the page was written from, and the document's version now. */
  version: number
  currentVersion: number
}

export type PageVersion = {
  version: number
  title: string
  note: string | null
  author: string | null
  byAgent: boolean
  createdAt: Date
}

export type Proposal = {
  id: string
  kind: "edit" | "new_page" | "link"
  pageId: string | null
  title: string
  body: string | null
  phrase: string | null
  reason: string | null
  baseVersion: number | null
  createdAt: Date
}

export type PageDetail = PageSummary & {
  body: string
  currentVersion: number
  publishedAt: Date | null
  links: PageLink[]
  backlinks: Backlink[]
  mentions: Mention[]
  sources: PageSource[]
  versions: PageVersion[]
  proposals: Proposal[]
}

const newId = () => crypto.randomUUID()

function cleanTitle(title: string) {
  const clean = title.replace(/\s+/g, " ").trim()
  if (!clean || clean.length > PAGE_TITLE_MAX_LENGTH || /[[\]|#]/.test(clean))
    throw new KnowledgeInputError("pageTitle")
  return clean
}

function cleanBody(body: string) {
  const clean = body.replace(/\r\n?/g, "\n").trimEnd()
  if (clean.length > PAGE_BODY_MAX_LENGTH)
    throw new KnowledgeInputError("pageBody")
  return clean
}

// Drizzle writes a select list of one table without table names, so a subquery in it names the outer row in full.
const PAGE_ID = sql.raw(`"wiki_page"."id"`)
const staleExpr = sql<boolean>`exists (select 1 from ${wikiPageSource} s join ${knowledgeDocument} d2 on d2.id = s.document_id where s.page_id = ${PAGE_ID} and d2.current_version > s.document_version)`
const pendingExpr = sql<number>`(select count(*)::int from ${wikiProposal} p where p.page_id = ${PAGE_ID} and p.status = 'pending')`

const summaryColumns = {
  id: wikiPage.id,
  slug: wikiPage.slug,
  title: wikiPage.title,
  status: wikiPage.status,
  tags: wikiPage.tags,
  visibility: wikiPage.visibility,
  stale: staleExpr,
  pending: pendingExpr,
  createdByAgent: wikiPage.createdByAgent,
  updatedAt: wikiPage.updatedAt,
}

function summary(row: PageSummary): PageSummary {
  return { ...row, stale: !!row.stale, updatedAt: new Date(row.updatedAt) }
}

/** The pages the reader may open, by title. */
export async function listPages(
  db: Db,
  reader: KnowledgeReader
): Promise<PageSummary[]> {
  const rows = await db
    .select(summaryColumns)
    .from(wikiPage)
    .where(
      and(
        eq(wikiPage.organizationId, reader.organizationId),
        pageReadable(reader)
      )
    )
    .orderBy(sql`lower(${wikiPage.title})`)
  return (rows as PageSummary[]).map(summary)
}

/** Titles of readable pages that start with (or contain) the typed words, for [[ completion. */
export async function findPages(
  db: Db,
  reader: KnowledgeReader,
  typed: string,
  limit = 8
): Promise<{ id: string; slug: string; title: string; tags: string[] }[]> {
  const words = typed.trim().replace(/[\\%_]/g, (c) => `\\${c}`)
  return db
    .select({
      id: wikiPage.id,
      slug: wikiPage.slug,
      title: wikiPage.title,
      tags: wikiPage.tags,
    })
    .from(wikiPage)
    .where(
      and(
        eq(wikiPage.organizationId, reader.organizationId),
        pageReadable(reader),
        sql`${wikiPage.title} ilike ${`%${words}%`}`
      )
    )
    .orderBy(
      sql`case when ${wikiPage.title} ilike ${`${words}%`} then 0 else 1 end`,
      sql`lower(${wikiPage.title})`
    )
    .limit(limit)
}

async function readablePageRow(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string
) {
  const [row] = await db
    .select()
    .from(wikiPage)
    .where(
      and(
        eq(wikiPage.organizationId, reader.organizationId),
        sql`(${wikiPage.id} = ${idOrSlug} or ${wikiPage.slug} = ${idOrSlug})`,
        pageReadable(reader)
      )
    )
    .limit(1)
  return row ?? null
}

/** One page the reader may open, by id or address, with everything the page view shows; or null. */
export async function getPage(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string
): Promise<PageDetail | null> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return null
  const id = row.id
  const org = reader.organizationId
  const [
    [head],
    linkRows,
    backlinks,
    candidates,
    sources,
    versions,
    proposals,
  ] = await Promise.all([
    db
      .select(summaryColumns)
      .from(wikiPage)
      .where(and(eq(wikiPage.organizationId, org), eq(wikiPage.id, id))),
    db
      .select({
        target: wikiLink.target,
        toPageId: wikiLink.toPageId,
        readable: sql<boolean>`${wikiLink.toPageId} in ${readablePageIds(reader)}`,
        slug: sql<
          string | null
        >`(select p.slug from ${wikiPage} p where p.id = "wiki_link"."to_page_id")`,
        title: sql<
          string | null
        >`(select p.title from ${wikiPage} p where p.id = "wiki_link"."to_page_id")`,
      })
      .from(wikiLink)
      .where(
        and(eq(wikiLink.organizationId, org), eq(wikiLink.fromPageId, id))
      ),
    db
      .select({
        id: wikiPage.id,
        slug: wikiPage.slug,
        title: wikiPage.title,
        context: wikiLink.context,
      })
      .from(wikiLink)
      .innerJoin(wikiPage, eq(wikiPage.id, wikiLink.fromPageId))
      .where(
        and(
          eq(wikiLink.organizationId, org),
          eq(wikiLink.toPageId, id),
          ne(wikiLink.fromPageId, id),
          eq(wikiPage.organizationId, org),
          pageReadable(reader)
        )
      )
      .orderBy(sql`lower(${wikiPage.title})`),
    // Pages that name this one in plain words: narrowed in SQL, confirmed on whole words below.
    db
      .select({
        id: wikiPage.id,
        slug: wikiPage.slug,
        title: wikiPage.title,
        body: wikiPage.body,
      })
      .from(wikiPage)
      .where(
        and(
          eq(wikiPage.organizationId, org),
          ne(wikiPage.id, id),
          pageReadable(reader),
          sql`${wikiPage.body} ilike ${`%${row.title.replace(/[\\%_]/g, (c) => `\\${c}`)}%`}`,
          sql`not exists (select 1 from ${wikiLink} l where l.from_page_id = ${wikiPage.id} and l.to_page_id = ${id})`
        )
      )
      .orderBy(sql`lower(${wikiPage.title})`)
      .limit(50),
    db
      .select({
        documentId: wikiPageSource.documentId,
        title: knowledgeDocument.title,
        version: wikiPageSource.documentVersion,
        currentVersion: knowledgeDocument.currentVersion,
      })
      .from(wikiPageSource)
      .innerJoin(
        knowledgeDocument,
        eq(knowledgeDocument.id, wikiPageSource.documentId)
      )
      .where(
        and(
          eq(wikiPageSource.organizationId, org),
          eq(wikiPageSource.pageId, id),
          eq(knowledgeDocument.organizationId, org),
          documentReadable(reader)
        )
      )
      .orderBy(asc(knowledgeDocument.title)),
    db
      .select({
        version: wikiPageVersion.version,
        title: wikiPageVersion.title,
        note: wikiPageVersion.note,
        author: user.name,
        byAgent: wikiPageVersion.byAgent,
        createdAt: wikiPageVersion.createdAt,
      })
      .from(wikiPageVersion)
      .leftJoin(user, eq(user.id, wikiPageVersion.authorId))
      .where(
        and(
          eq(wikiPageVersion.organizationId, org),
          eq(wikiPageVersion.pageId, id)
        )
      )
      .orderBy(desc(wikiPageVersion.version)),
    listProposals(db, reader, id),
  ])
  const written = parseWikilinks(row.body)
  const byTarget = new Map(linkRows.map((l) => [l.target, l]))
  const seen = new Set<string>()
  const links: PageLink[] = []
  for (const link of written) {
    if (seen.has(link.target)) continue
    seen.add(link.target)
    const stored = byTarget.get(link.target)
    links.push({
      title: link.title,
      label: link.label,
      page:
        stored?.toPageId && stored.readable && stored.slug && stored.title
          ? { id: stored.toPageId, slug: stored.slug, title: stored.title }
          : null,
    })
  }
  const mentions: Mention[] = []
  for (const page of candidates) {
    const [first] = findMentions(page.body, row.title)
    if (first)
      mentions.push({
        id: page.id,
        slug: page.slug,
        title: page.title,
        context: contextAround(page.body, first.start, first.end),
      })
  }
  return {
    ...summary(head as PageSummary),
    body: row.body,
    currentVersion: row.currentVersion,
    publishedAt: row.publishedAt,
    links,
    backlinks,
    mentions,
    sources,
    versions: versions.map((v) => ({ ...v, createdAt: new Date(v.createdAt) })),
    proposals,
  }
}

/** Stores the links a body holds, and points them at the pages that have those titles today. */
async function writeLinks(
  tx: Pick<Db, "select" | "insert" | "delete" | "update">,
  organizationId: string,
  pageId: string,
  body: string
) {
  await tx.delete(wikiLink).where(eq(wikiLink.fromPageId, pageId))
  const parsed = parseWikilinks(body)
  const unique = new Map<string, (typeof parsed)[number]>()
  for (const link of parsed)
    if (!unique.has(link.target)) unique.set(link.target, link)
  if (!unique.size) return
  const targets = [...unique.keys()]
  const pages = await tx
    .select({ id: wikiPage.id, title: wikiPage.title })
    .from(wikiPage)
    .where(
      and(
        eq(wikiPage.organizationId, organizationId),
        inArray(sql`lower(${wikiPage.title})`, targets)
      )
    )
  const byTitle = new Map(pages.map((p) => [linkTarget(p.title), p.id]))
  await tx.insert(wikiLink).values(
    [...unique.values()].map((link) => ({
      organizationId,
      fromPageId: pageId,
      target: link.target,
      toPageId: byTitle.get(link.target) ?? null,
      context: contextAround(body, link.start, link.end),
    }))
  )
}

/** Links written before a page with this title existed now point at it; links to its old title no longer do. */
async function retarget(
  tx: Pick<Db, "update">,
  organizationId: string,
  pageId: string,
  title: string
) {
  await tx
    .update(wikiLink)
    .set({ toPageId: null })
    .where(
      and(
        eq(wikiLink.organizationId, organizationId),
        eq(wikiLink.toPageId, pageId),
        ne(wikiLink.target, linkTarget(title))
      )
    )
  await tx
    .update(wikiLink)
    .set({ toPageId: pageId })
    .where(
      and(
        eq(wikiLink.organizationId, organizationId),
        eq(wikiLink.target, linkTarget(title))
      )
    )
}

/** Addresses the app uses under the wiki for its own pages: a page never takes one. */
export const RESERVED_SLUGS = new Set(["new", "graph"])

async function freeSlug(
  db: Pick<Db, "select">,
  organizationId: string,
  title: string
) {
  const base = slugify(title)
  const taken = await db
    .select({ slug: wikiPage.slug })
    .from(wikiPage)
    .where(
      and(
        eq(wikiPage.organizationId, organizationId),
        sql`(${wikiPage.slug} = ${base} or ${wikiPage.slug} like ${`${base}-%`})`
      )
    )
  const used = new Set(taken.map((t) => t.slug))
  if (!used.has(base) && !RESERVED_SLUGS.has(base)) return base
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`
}

async function titleTaken(
  db: Pick<Db, "select">,
  organizationId: string,
  title: string,
  except?: string
) {
  const [row] = await db
    .select({ id: wikiPage.id })
    .from(wikiPage)
    .where(
      and(
        eq(wikiPage.organizationId, organizationId),
        sql`lower(${wikiPage.title}) = ${linkTarget(title)}`,
        except ? ne(wikiPage.id, except) : sql`true`
      )
    )
    .limit(1)
  return !!row
}

/** Records which documents a page was written from, at their versions now. Only documents the reader may open count. */
async function writeSources(
  db: Db,
  reader: KnowledgeReader,
  pageId: string,
  documentIds: string[]
) {
  const ids = [...new Set(documentIds)]
  await db.delete(wikiPageSource).where(eq(wikiPageSource.pageId, pageId))
  if (!ids.length) return
  const docs = await db
    .select({
      id: knowledgeDocument.id,
      version: knowledgeDocument.currentVersion,
    })
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.organizationId, reader.organizationId),
        inArray(knowledgeDocument.id, ids),
        documentReadable(reader)
      )
    )
  if (docs.length !== ids.length) throw new KnowledgeInputError("source")
  await db.insert(wikiPageSource).values(
    docs.map((doc) => ({
      organizationId: reader.organizationId,
      pageId,
      documentId: doc.id,
      documentVersion: doc.version,
    }))
  )
}

/** A new page, as a draft. Its title must be free in the workspace (links are matched by title). */
export async function createPage(
  db: Db,
  reader: KnowledgeReader,
  input: {
    title: string
    body?: string
    tags?: string[]
    visibility?: KnowledgeVisibility
    sourceIds?: string[]
  },
  options: { byAgent?: boolean } = {}
): Promise<PageSummary> {
  const title = cleanTitle(input.title)
  const body = cleanBody(input.body ?? "")
  const tags = cleanTags(input.tags ?? [])
  const visibility = input.visibility ?? "workspace"
  if (visibility !== "workspace" && visibility !== "restricted")
    throw new KnowledgeInputError("visibility")
  const org = reader.organizationId
  if (await titleTaken(db, org, title))
    throw new KnowledgeInputError("titleTaken")
  const id = newId()
  await db.transaction(async (tx) => {
    const slug = await freeSlug(tx, org, title)
    await tx.insert(wikiPage).values({
      id,
      organizationId: org,
      slug,
      title,
      body,
      tags,
      visibility,
      status: "draft",
      createdBy: options.byAgent ? null : reader.userId,
      createdByAgent: !!options.byAgent,
    })
    await tx.insert(wikiPageVersion).values({
      id: newId(),
      organizationId: org,
      pageId: id,
      version: 1,
      title,
      body,
      authorId: options.byAgent ? null : reader.userId,
      byAgent: !!options.byAgent,
    })
    if (
      visibility === "restricted" &&
      !isKnowledgeManager(reader) &&
      !options.byAgent
    )
      await tx.insert(knowledgeGrant).values({
        id: newId(),
        organizationId: org,
        userId: reader.userId,
        pageId: id,
      })
    await writeLinks(tx, org, id, body)
    await retarget(tx, org, id, title)
  })
  if (input.sourceIds?.length)
    await writeSources(db, reader, id, input.sourceIds)
  const [row] = await db
    .select(summaryColumns)
    .from(wikiPage)
    .where(and(eq(wikiPage.organizationId, org), eq(wikiPage.id, id)))
  return summary(row as PageSummary)
}

/**
 * A person's edit: a new version with the new title, body or tags. A published page stays published (people need no
 * approval; only the agent does).
 */
export async function updatePage(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string,
  input: {
    title?: string
    body?: string
    tags?: string[]
    note?: string | null
  },
  options: { byAgent?: boolean } = {}
): Promise<number | null> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return null
  const title = input.title !== undefined ? cleanTitle(input.title) : row.title
  const body = input.body !== undefined ? cleanBody(input.body) : row.body
  const tags = input.tags !== undefined ? cleanTags(input.tags) : row.tags
  const org = reader.organizationId
  if (title !== row.title && (await titleTaken(db, org, title, row.id)))
    throw new KnowledgeInputError("titleTaken")
  if (title === row.title && body === row.body) {
    if (input.tags !== undefined)
      await db
        .update(wikiPage)
        .set({ tags })
        .where(and(eq(wikiPage.organizationId, org), eq(wikiPage.id, row.id)))
    return row.currentVersion
  }
  const next = row.currentVersion + 1
  await db.transaction(async (tx) => {
    await tx
      .update(wikiPage)
      .set({ title, body, tags, currentVersion: next })
      .where(and(eq(wikiPage.organizationId, org), eq(wikiPage.id, row.id)))
    await tx.insert(wikiPageVersion).values({
      id: newId(),
      organizationId: org,
      pageId: row.id,
      version: next,
      title,
      body,
      note: input.note?.trim() || null,
      authorId: options.byAgent ? null : reader.userId,
      byAgent: !!options.byAgent,
    })
    await writeLinks(tx, org, row.id, body)
    if (title !== row.title) await retarget(tx, org, row.id, title)
  })
  return next
}

/** Publishes a draft. Only a person can: the agent's tools never call this. */
export async function publishPage(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string
): Promise<boolean> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return false
  await db
    .update(wikiPage)
    .set({ status: "published", publishedAt: new Date() })
    .where(
      and(
        eq(wikiPage.organizationId, reader.organizationId),
        eq(wikiPage.id, row.id)
      )
    )
  return true
}

/** Brings back an old version's title and body as a new version. */
export async function restorePageVersion(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string,
  version: number
): Promise<number | null> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return null
  const [old] = await db
    .select()
    .from(wikiPageVersion)
    .where(
      and(
        eq(wikiPageVersion.organizationId, reader.organizationId),
        eq(wikiPageVersion.pageId, row.id),
        eq(wikiPageVersion.version, version)
      )
    )
    .limit(1)
  if (!old) throw new KnowledgeInputError("version")
  return updatePage(db, reader, row.id, {
    title: old.title,
    body: old.body,
    note: `restored:${old.version}`,
  })
}

export async function deletePage(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string
): Promise<boolean> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return false
  await db
    .delete(wikiPage)
    .where(
      and(
        eq(wikiPage.organizationId, reader.organizationId),
        eq(wikiPage.id, row.id)
      )
    )
  return true
}

/** Marks a stale page current: its sources are recorded again at their versions now. */
export async function refreshPageSources(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string
): Promise<boolean> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return false
  await db
    .update(wikiPageSource)
    .set({
      documentVersion: sql`(select d.current_version from ${knowledgeDocument} d where d.id = ${wikiPageSource.documentId})`,
    })
    .where(
      and(
        eq(wikiPageSource.organizationId, reader.organizationId),
        eq(wikiPageSource.pageId, row.id),
        sql`${wikiPageSource.documentId} in ${readableDocumentIds(reader)}`
      )
    )
  return true
}

export async function setPageSources(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string,
  documentIds: string[]
): Promise<boolean> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return false
  await writeSources(db, reader, row.id, documentIds)
  return true
}

// --- Proposals: what the agent suggests, and people decide ----------------------------------------------------------

const proposalColumns = {
  id: wikiProposal.id,
  kind: wikiProposal.kind,
  pageId: wikiProposal.pageId,
  title: wikiProposal.title,
  body: wikiProposal.body,
  phrase: wikiProposal.phrase,
  reason: wikiProposal.reason,
  baseVersion: wikiProposal.baseVersion,
  createdAt: wikiProposal.createdAt,
}

/** Pending proposals on a page (or new notes, with `pageId` null) the reader may open. */
export async function listProposals(
  db: Db,
  reader: KnowledgeReader,
  pageId?: string | null
): Promise<Proposal[]> {
  const rows = await db
    .select(proposalColumns)
    .from(wikiProposal)
    .where(
      and(
        eq(wikiProposal.organizationId, reader.organizationId),
        eq(wikiProposal.status, "pending"),
        pageId === undefined
          ? sql`(${wikiProposal.pageId} is null or ${wikiProposal.pageId} in ${readablePageIds(reader)})`
          : pageId === null
            ? sql`${wikiProposal.pageId} is null`
            : sql`${wikiProposal.pageId} = ${pageId} and ${wikiProposal.pageId} in ${readablePageIds(reader)}`
      )
    )
    .orderBy(asc(wikiProposal.createdAt))
  return rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt) }))
}

/**
 * The agent proposes a change. It acts for the workspace (`organizationId` from route auth); the page must belong to
 * it. Nothing changes until a person approves.
 */
export async function propose(
  db: Db,
  organizationId: string,
  input:
    | {
        kind: "edit"
        pageId: string
        title: string
        body: string
        reason?: string
      }
    | { kind: "new_page"; title: string; body: string; reason?: string }
    | {
        kind: "link"
        pageId: string
        phrase: string
        title: string
        reason?: string
      }
): Promise<string | null> {
  let baseVersion: number | null = null
  if (input.kind !== "new_page") {
    const [page] = await db
      .select({ version: wikiPage.currentVersion })
      .from(wikiPage)
      .where(
        and(
          eq(wikiPage.organizationId, organizationId),
          eq(wikiPage.id, input.pageId)
        )
      )
      .limit(1)
    if (!page) return null
    baseVersion = page.version
  }
  const id = newId()
  await db.insert(wikiProposal).values({
    id,
    organizationId,
    kind: input.kind,
    pageId: input.kind === "new_page" ? null : input.pageId,
    title: cleanTitle(input.title),
    body: input.kind === "link" ? null : cleanBody(input.body),
    phrase: input.kind === "link" ? input.phrase : null,
    reason: input.reason?.trim() || null,
    baseVersion,
  })
  return id
}

/**
 * Link suggestions for a page, made without a model: titles of other pages the reader may open that the page mentions
 * in plain words. Stored as pending link proposals by the agent (one per title), so the page shows them under "Eve
 * suggests" and a person accepts or rejects each. Returns how many are pending for the page.
 */
export async function suggestLinks(
  db: Db,
  reader: KnowledgeReader,
  idOrSlug: string
): Promise<number> {
  const row = await readablePageRow(db, reader, idOrSlug)
  if (!row) return 0
  const [others, existing] = await Promise.all([
    db
      .select({ id: wikiPage.id, title: wikiPage.title })
      .from(wikiPage)
      .where(
        and(
          eq(wikiPage.organizationId, reader.organizationId),
          ne(wikiPage.id, row.id),
          pageReadable(reader)
        )
      ),
    db
      .select({ title: wikiProposal.title })
      .from(wikiProposal)
      .where(
        and(
          eq(wikiProposal.organizationId, reader.organizationId),
          eq(wikiProposal.pageId, row.id),
          eq(wikiProposal.kind, "link")
        )
      ),
  ])
  const linked = new Set(parseWikilinks(row.body).map((l) => l.target))
  const proposed = new Set(existing.map((p) => linkTarget(p.title)))
  for (const other of others) {
    const target = linkTarget(other.title)
    if (linked.has(target) || proposed.has(target)) continue
    const [first] = findMentions(row.body, other.title)
    if (!first) continue
    const paragraph = row.body.slice(0, first.start).split(/\n\s*\n/).length
    await propose(db, reader.organizationId, {
      kind: "link",
      pageId: row.id,
      phrase: row.body.slice(first.start, first.end),
      title: other.title,
      reason: `paragraph:${paragraph}`,
    })
  }
  return (await listProposals(db, reader, row.id)).filter(
    (p) => p.kind === "link"
  ).length
}

/**
 * A person approves or rejects a proposal. Approving an edit or a link writes a new version by the agent; approving a
 * new note creates it as a draft. Returns the page the change landed on, or null when there was nothing to decide.
 */
export async function decideProposal(
  db: Db,
  reader: KnowledgeReader,
  proposalId: string,
  approve: boolean
): Promise<{ pageId: string | null } | null> {
  const [proposal] = await db
    .select()
    .from(wikiProposal)
    .where(
      and(
        eq(wikiProposal.organizationId, reader.organizationId),
        eq(wikiProposal.id, proposalId),
        eq(wikiProposal.status, "pending"),
        sql`(${wikiProposal.pageId} is null or ${wikiProposal.pageId} in ${readablePageIds(reader)})`
      )
    )
    .limit(1)
  if (!proposal) return null
  let pageId = proposal.pageId
  if (approve) {
    if (proposal.kind === "edit" && pageId) {
      await updatePage(
        db,
        reader,
        pageId,
        {
          title: proposal.title,
          body: proposal.body ?? "",
          note: proposal.reason,
        },
        { byAgent: true }
      )
    } else if (proposal.kind === "link" && pageId) {
      const page = await readablePageRow(db, reader, pageId)
      const body =
        page &&
        linkFirstMention(page.body, proposal.phrase ?? "", proposal.title)
      if (!body) throw new KnowledgeInputError("mentionGone")
      await updatePage(db, reader, pageId, { body }, { byAgent: true })
    } else if (proposal.kind === "new_page") {
      const page = await createPage(
        db,
        reader,
        { title: proposal.title, body: proposal.body ?? "" },
        { byAgent: true }
      )
      pageId = page.id
    }
  }
  await db
    .update(wikiProposal)
    .set({
      status: approve ? "approved" : "rejected",
      decidedBy: reader.userId,
      decidedAt: new Date(),
    })
    .where(
      and(
        eq(wikiProposal.organizationId, reader.organizationId),
        eq(wikiProposal.id, proposal.id)
      )
    )
  return { pageId }
}

// --- Graph (N10, N11) ------------------------------------------------------------------------------------------------

export type GraphNode = {
  id: string
  kind: "page" | "document" | "tag"
  label: string
  /** The page's address, for a page. */
  slug?: string
  stale?: boolean
  draft?: boolean
  tags?: string[]
}

export type GraphEdge = {
  source: string
  target: string
  kind: "link" | "source" | "tag"
}

export type KnowledgeGraph = { nodes: GraphNode[]; edges: GraphEdge[] }

/**
 * Notes, the documents they were written from and their tags, with the links between them, all filtered by what the
 * reader may open: an edge is kept only when both of its ends are. Document and tag ids are prefixed (`doc:`, `tag:`) so
 * they never collide with a page id.
 */
export async function knowledgeGraph(
  db: Db,
  reader: KnowledgeReader,
  options: { documents?: boolean; tags?: boolean } = {}
): Promise<KnowledgeGraph> {
  const org = reader.organizationId
  const [pages, links, sources] = await Promise.all([
    listPages(db, reader),
    db
      .select({ from: wikiLink.fromPageId, to: wikiLink.toPageId })
      .from(wikiLink)
      .where(
        and(
          eq(wikiLink.organizationId, org),
          sql`${wikiLink.toPageId} is not null`,
          sql`${wikiLink.fromPageId} in ${readablePageIds(reader)}`,
          sql`${wikiLink.toPageId} in ${readablePageIds(reader)}`
        )
      ),
    options.documents === false
      ? Promise.resolve([])
      : db
          .select({
            pageId: wikiPageSource.pageId,
            documentId: knowledgeDocument.id,
            title: knowledgeDocument.title,
          })
          .from(wikiPageSource)
          .innerJoin(
            knowledgeDocument,
            eq(knowledgeDocument.id, wikiPageSource.documentId)
          )
          .where(
            and(
              eq(wikiPageSource.organizationId, org),
              eq(knowledgeDocument.organizationId, org),
              documentReadable(reader),
              sql`${wikiPageSource.pageId} in ${readablePageIds(reader)}`
            )
          ),
  ])
  const nodes: GraphNode[] = pages.map((p) => ({
    id: p.id,
    kind: "page",
    label: p.title,
    slug: p.slug,
    stale: p.stale,
    draft: p.status === "draft",
    tags: p.tags,
  }))
  const edges: GraphEdge[] = []
  const pageIds = new Set(pages.map((p) => p.id))
  const seenEdge = new Set<string>()
  for (const link of links) {
    if (!link.to || link.from === link.to) continue
    if (!pageIds.has(link.from) || !pageIds.has(link.to)) continue
    const key = `${link.from}>${link.to}`
    if (seenEdge.has(key)) continue
    seenEdge.add(key)
    edges.push({ source: link.from, target: link.to, kind: "link" })
  }
  const docs = new Map<string, string>()
  for (const s of sources) {
    docs.set(s.documentId, s.title)
    edges.push({
      source: s.pageId,
      target: `doc:${s.documentId}`,
      kind: "source",
    })
  }
  for (const [id, title] of docs)
    nodes.push({ id: `doc:${id}`, kind: "document", label: title })
  if (options.tags) {
    const tags = new Set(pages.flatMap((p) => p.tags))
    for (const tag of tags)
      nodes.push({ id: `tag:${tag}`, kind: "tag", label: tag })
    for (const p of pages)
      for (const tag of p.tags)
        edges.push({ source: p.id, target: `tag:${tag}`, kind: "tag" })
  }
  return { nodes, edges }
}
