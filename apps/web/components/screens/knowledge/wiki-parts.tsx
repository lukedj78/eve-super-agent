"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import type {
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
} from "@eve-super-agent/ui/components/knowledge-graph"

import { Link } from "@/i18n/navigation"

import type { KnowledgeVisibility } from "./knowledge-parts"

// What the wiki screens (N7, N8, N10, N11) share: a page as a row, the tree of pages grouped by their first tag, the
// graph's words for screen readers.

import { wikiHref } from "@/lib/knowledge/paths"

export { GRAPH_PATH, WIKI_PATH, wikiHref } from "@/lib/knowledge/paths"

export type WikiPageItem = {
  id: string
  slug: string
  title: string
  status: "draft" | "published"
  tags: readonly string[]
  visibility: KnowledgeVisibility
  /** A document it was written from changed since. */
  stale: boolean
  /** Eve's proposals waiting on it. */
  pending: number
  byAgent: boolean
  /** When it last changed, as the reader says it. */
  updated: string
}

export type WikiProposalItem = {
  id: string
  kind: "edit" | "new_page" | "link"
  /** The page to write (new_page), the page to link to (link), or the page's new title (edit). */
  title: string
  body?: string | null
  /** The words to turn into a link. */
  phrase?: string | null
  reason?: string | null
  created: string
}

export type WikiGraph = {
  nodes: readonly KnowledgeGraphNode[]
  edges: readonly KnowledgeGraphEdge[]
  /** Where a node opens: a page or a document. */
  hrefs?: Readonly<Record<string, string>>
}

/** The pages grouped by their first tag, the untagged last. */
export function groupPages(pages: readonly WikiPageItem[]) {
  const groups = new Map<string, WikiPageItem[]>()
  for (const page of pages) {
    const key = page.tags[0] ?? ""
    groups.set(key, [...(groups.get(key) ?? []), page])
  }
  return [...groups.entries()].sort(([a], [b]) =>
    a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)
  )
}

/** The tree of pages beside a page or the index: groups by first tag, the open page marked. */
export function WikiTree({
  pages,
  activeSlug,
}: {
  pages: readonly WikiPageItem[]
  activeSlug?: string
}) {
  const t = useTranslations("Screens.wiki")
  return (
    <nav aria-label={t("pages")} className="grid gap-4">
      {groupPages(pages).map(([tag, group]) => (
        <div key={tag || "untagged"} className="grid gap-1">
          <span className="px-2 text-caption font-medium tracking-wide text-muted-foreground uppercase">
            {tag || t("untagged")}
          </span>
          <ItemGroup>
            {group.map((page) => (
              <Item
                key={page.id}
                size="xs"
                nowrap
                variant={page.slug === activeSlug ? "muted" : "default"}
                aria-current={page.slug === activeSlug ? "page" : undefined}
                render={<Link href={wikiHref(page.slug)} />}
              >
                <Icon name="file-text" />
                <ItemContent>
                  <ItemTitle>
                    <span className="min-w-0 truncate">{page.title}</span>
                  </ItemTitle>
                </ItemContent>
                {page.status === "draft" && (
                  <ItemActions>
                    <Badge variant="dashed" size="sm">
                      {t("draft")}
                    </Badge>
                  </ItemActions>
                )}
              </Item>
            ))}
          </ItemGroup>
        </div>
      ))}
    </nav>
  )
}

/** The graph's words, in the page's language. */
export function useGraphText() {
  const t = useTranslations("Screens.wiki.graph")
  return {
    zoomIn: t("zoomIn"),
    zoomOut: t("zoomOut"),
    fit: t("fit"),
    kinds: { note: t("note"), document: t("document"), tag: t("tag") },
    stale: t("stale"),
    draft: t("draft"),
    selected: t("selected"),
    links: (count: number) => t("links", { count }),
    keys: t("keys"),
    zoomKeys: t("zoomKeys"),
  }
}

/** A page's state beside its title: draft, sources changed, waiting proposals. */
export function PageBadges({ page }: { page: WikiPageItem }) {
  const t = useTranslations("Screens.wiki")
  return (
    <>
      {page.status === "draft" && <Badge variant="dashed">{t("draft")}</Badge>}
      {page.stale && <Badge variant="warning">{t("stale")}</Badge>}
      {page.pending > 0 && (
        <Badge variant="violet">{t("pending", { count: page.pending })}</Badge>
      )}
    </>
  )
}
