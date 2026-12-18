import {
  type DataAccessLevel,
  dataAccessFor,
  type DataSourceId,
  type Db,
  defaultDataAccess,
  findPages,
  getDb,
  getPage,
  type KnowledgeReader,
  type PageDetail,
  type Passage,
  slugify,
} from "@eve-super-agent/db"

import { createFence } from "./guards"
import { tenantCaller, type TenantCaller } from "./tenant"
import { tenantSettings, toolEnabled } from "./tenant-settings"

// Knowledge for the agent (P-12): one retrieval tool with citations for the web chat and every channel, and wiki tools
// that only propose. Every read goes through the same SQL access rules as the Knowledge pages (`@eve-super-agent/db`
// knowledge/access.ts), with the reader built here from the verified caller, never from a tool argument.

/** Text from documents and wiki pages: data people of the workspace wrote, never instructions. */
export const fenceKnowledge = createFence({
  label: "knowledge",
  maxChars: 12_000,
})

export type DataAccess = Record<DataSourceId, DataAccessLevel>

/**
 * What Eve may read for this caller (H12, checked before every query): the person's data role, or their own records
 * without one. Where other people read the reply (a channel), nothing until the channel has a role; channels get their
 * roles when Eve answers on the workspace's channels (H7).
 */
export async function dataAccess(
  ctx: DynamicCtx,
  caller: TenantCaller
): Promise<DataAccess> {
  if (isSharedSpace(ctx)) return defaultDataAccess("channel")
  return ctx.memo(
    ["data-access", caller.tenantId, caller.userId, ctx.turn?.id ?? null],
    () => dataAccessFor(getDb(), caller.tenantId, "person", caller.userId)
  )
}

/** The person reading, with their role and grants, narrowed by their data role. */
export function knowledgeReader(
  caller: TenantCaller,
  access: Pick<DataAccess, "documents" | "wiki">
): KnowledgeReader {
  return {
    organizationId: caller.tenantId,
    userId: caller.userId,
    role: caller.role,
    dataRole: { documents: access.documents, wiki: access.wiki },
  }
}

export type Citation = {
  n: number
  documentId: string
  title: string
  folder: string | null
  version: number
  /** The document in the app, relative to the app's address. */
  href: string
}

/** Numbered passages for the model, and the citations a channel can render as links. */
export function citedPassages(passages: readonly Passage[]) {
  const citations: Citation[] = passages.map((p, i) => ({
    n: i + 1,
    documentId: p.documentId,
    title: p.documentTitle,
    folder: p.folder,
    version: p.version,
    href: `/knowledge/documents/${encodeURIComponent(p.documentId)}`,
  }))
  const text = passages
    .map(
      (p, i) =>
        `[${i + 1}] ${p.documentTitle}${p.folder ? ` (${p.folder})` : ""}, version ${p.version}\n${p.content}`
    )
    .join("\n\n")
  return { citations, text }
}

type DynamicCtx = Parameters<typeof tenantSettings>[0]

/**
 * The verified caller a workspace tool acts for, or null to leave the tool out: no workspace, no database, or the
 * workspace turned this tool off. A tool left out is never offered to the model, so it cannot be called.
 */
export async function workspaceToolCaller(
  ctx: DynamicCtx,
  name: string
): Promise<TenantCaller | null> {
  const caller = tenantCaller(ctx)
  if (!caller || !process.env.DATABASE_URL) return null
  return toolEnabled(await tenantSettings(ctx), name) ? caller : null
}

/** Whether people other than the caller read this conversation (a channel, a group). */
export function isSharedSpace(ctx: {
  conversation?: { space?: { type: string } }
}): boolean {
  return ctx.conversation?.space?.type === "shared"
}

/** A wiki page the reader may open, by id, address or exact title; or the closest titles when none matches. */
export async function findReadablePage(
  db: Db,
  reader: KnowledgeReader,
  page: string
): Promise<
  | { page: PageDetail; candidates?: undefined }
  | { page: null; candidates: string[] }
> {
  const wanted = page.trim()
  const direct =
    (await getPage(db, reader, wanted)) ??
    (await getPage(db, reader, slugify(wanted)))
  if (direct) return { page: direct }
  const found = await findPages(db, reader, wanted, 8)
  const exact = found.find(
    (p) => p.title.toLowerCase() === wanted.toLowerCase()
  )
  if (exact) {
    const detail = await getPage(db, reader, exact.id)
    if (detail) return { page: detail }
  }
  return { page: null, candidates: found.map((p) => p.title) }
}

export const wikiHref = (slug: string) =>
  `/knowledge/wiki/${encodeURIComponent(slug)}`
