import "server-only"

import type {
  DocumentRecord,
  DocumentVersionRecord,
  KnowledgeGraph,
  PageDetail,
  PageSummary,
  Proposal,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { KnowledgeDocument } from "@/components/screens/knowledge/knowledge-parts"
import type { DocumentVersion } from "@/components/screens/knowledge/n3-document"
import type { WikiPageDetail } from "@/components/screens/knowledge/n11-page"
import type {
  WikiGraph,
  WikiPageItem,
  WikiProposalItem,
} from "@/components/screens/knowledge/wiki-parts"
import { wikiHref } from "@/lib/knowledge/paths"

// The knowledge pages' records as the views take them: dates said the way the reader says them, on the server, so the
// page and its first paint agree.

const DAY = 24 * 60 * 60 * 1000

export async function knowledgeWords() {
  const [t, format] = await Promise.all([
    getTranslations("Screens.knowledge"),
    getFormatter(),
  ])
  const now = new Date()
  const dayOf = (date: Date) =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  /** "Today, 09:12", "Yesterday", "Dec 14", "Dec 14, 2025". */
  const when = (date: Date) => {
    const days = Math.round((dayOf(now) - dayOf(date)) / DAY)
    if (days === 0)
      return t("today", {
        time: format.dateTime(date, { hour: "2-digit", minute: "2-digit" }),
      })
    if (days === 1) return t("yesterday")
    return format.dateTime(date, {
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    })
  }
  const document = (
    record: DocumentRecord & { passages?: number }
  ): KnowledgeDocument => ({
    id: record.id,
    title: record.title,
    kind: record.kind,
    folder: record.folder?.name ?? null,
    tags: record.tags,
    visibility: record.visibility,
    status: record.status,
    failure: record.failure,
    updated: when(record.updatedAt),
    indexed: record.indexedAt ? when(record.indexedAt) : null,
    sourceUrl: record.sourceUrl,
    passages: record.passages,
  })
  const version = (record: DocumentVersionRecord): DocumentVersion => {
    const restored = record.note?.match(/^restored:(\d+)$/)
    return {
      version: record.version,
      byline: [when(record.createdAt), record.author]
        .filter(Boolean)
        .join(", "),
      fileName: record.fileName,
      restoredFrom: restored ? Number(restored[1]) : null,
    }
  }
  const wikiPage = (record: PageSummary): WikiPageItem => ({
    id: record.id,
    slug: record.slug,
    title: record.title,
    status: record.status,
    tags: record.tags,
    visibility: record.visibility,
    stale: record.stale,
    pending: record.pending,
    byAgent: record.createdByAgent,
    updated: when(record.updatedAt),
  })
  const proposal = (record: Proposal): WikiProposalItem => ({
    id: record.id,
    kind: record.kind,
    title: record.title,
    body: record.body,
    phrase: record.phrase,
    reason: record.reason,
    created: when(record.createdAt),
  })
  const pageDetail = (record: PageDetail): WikiPageDetail => ({
    ...wikiPage(record),
    body: withoutTitleHeading(record.body, record.title),
    currentVersion: record.currentVersion,
    links: record.links.map((l) => ({
      title: l.title,
      slug: l.page?.slug ?? null,
    })),
    backlinks: record.backlinks.map(({ slug, title, context }) => ({
      slug,
      title,
      context: plainText(context),
    })),
    mentions: record.mentions.map(({ id, slug, title, context }) => ({
      id,
      slug,
      title,
      context: plainText(context),
    })),
    sources: record.sources,
    versions: record.versions.map((v) => ({
      version: v.version,
      byAgent: v.byAgent,
      byline: [when(v.createdAt), v.byAgent ? t("eve") : v.author]
        .filter(Boolean)
        .join(", "),
    })),
    proposals: record.proposals.map(proposal),
  })
  return { when, document, version, wikiPage, proposal, pageDetail }
}

/** The graph as the component draws it, and where each node opens. */
export function wikiGraph(graph: KnowledgeGraph): WikiGraph {
  const hrefs: Record<string, string> = {}
  for (const node of graph.nodes) {
    if (node.kind === "page" && node.slug) hrefs[node.id] = wikiHref(node.slug)
    if (node.kind === "document")
      hrefs[node.id] = `/knowledge/documents/${node.id.replace(/^doc:/, "")}`
  }
  return {
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      label: node.label,
      kind: node.kind === "page" ? "note" : node.kind,
      status: node.stale ? "stale" : node.draft ? "draft" : undefined,
    })),
    edges: graph.edges,
    hrefs,
  }
}

/** A page that opens with its own title as a heading shows it once, in the page's header. */
export function withoutTitleHeading(body: string, title: string) {
  const first = /^\s*#\s+(.+?)\s*#*\s*(?:\n|$)/.exec(body)
  if (!first || first[1]!.toLowerCase() !== title.toLowerCase()) return body
  return body.slice(first[0].length).replace(/^\s*\n/, "")
}

/** A passage quoted out of its page, as it reads: links as their words, no Markdown marks. */
export function plainText(text: string) {
  return text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/(^|\s)#{1,6}\s+/g, "$1")
    .replace(/(\*\*|__|`)/g, "")
    .replace(/(^|\s)[-*]\s+/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
}
