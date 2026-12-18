import {
  type Db,
  findPages,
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

/** No person has this id: a reader with it opens only what the whole workspace may open. */
const NOBODY = "shared-space-reader"

/**
 * Who reads. In the web chat or a direct message, the person, with their role and grants. In a channel other people share,
 * a plain member with no grants: the reply is read by everyone there, so it may draw only on what the whole workspace
 * may open, never on a document restricted to the person who asked.
 */
export function knowledgeReader(
  caller: TenantCaller,
  shared: boolean
): KnowledgeReader {
  return shared
    ? { organizationId: caller.tenantId, userId: NOBODY, role: "member" }
    : {
        organizationId: caller.tenantId,
        userId: caller.userId,
        role: caller.role,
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
