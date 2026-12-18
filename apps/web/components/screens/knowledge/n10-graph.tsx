"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@eve-super-agent/ui/components/input-group"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  KnowledgeGraph,
  type KnowledgeNodeKind,
} from "@eve-super-agent/ui/components/knowledge-graph"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eve-super-agent/ui/components/toggle-group"

import { Link, useRouter } from "@/i18n/navigation"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { useGraphText, WIKI_PATH, type WikiGraph } from "./wiki-parts"

// N10 · Graph (/knowledge/wiki/graph): every page the reader may open, the documents they were written from and their tags,
// with the links between them. Find a page, choose what shows, focus on a page and how many steps around it; the panel
// beside it tells what the chosen node links to, and opens it.

const KINDS: readonly KnowledgeNodeKind[] = ["note", "document", "tag"]
type Depth = "all" | "1" | "2" | "3"

export function GraphView({
  graph,
  focus: initialFocus = null,
  selected: initialSelected = initialFocus,
  query: initialQuery = "",
  error,
  onRetry,
}: {
  graph: WikiGraph
  /** A node to start on (`?focus=`). */
  focus?: string | null
  /** A node chosen at first, without focusing on it (the boards). */
  selected?: string | null
  /** A search typed at first (the boards). */
  query?: string
  error?: ScreenError
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.N10")
  const text = useGraphText()
  const router = useRouter()
  const [query, setQuery] = useState(initialQuery)
  const [kinds, setKinds] = useState<KnowledgeNodeKind[]>(["note", "document"])
  const [selected, setSelected] = useState<string | null>(initialSelected)
  const [focus, setFocus] = useState<string | null>(initialFocus)
  const [depth, setDepth] = useState<Depth>(initialFocus ? "2" : "all")
  const pages = graph.nodes.filter((n) => (n.kind ?? "note") === "note").length
  const node = graph.nodes.find((n) => n.id === selected) ?? null
  const label = (id: string) =>
    graph.nodes.find((n) => n.id === id)?.label ?? id
  // Two pages that link each other are one neighbour, not two.
  const neighbours = node
    ? [
        ...new Set(
          graph.edges
            .filter((e) => e.source === node.id || e.target === node.id)
            .map((e) => (e.source === node.id ? e.target : e.source))
        ),
      ]
    : []
  const open = (id: string) => {
    const href = graph.hrefs?.[id]
    if (href) router.push(href)
  }

  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : pages === 0 ? (
        <ScreenEmpty
          icon="chart-scatter"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button render={<Link href="/knowledge/wiki/new" />}>
              <Icon name="plus" />
              {t("newPage")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <InputGroup className="max-w-xs">
              <InputGroupAddon>
                <InputGroupText>
                  <Icon name="search" />
                </InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                aria-label={t("find")}
                placeholder={t("find")}
                value={query}
                onValueChange={setQuery}
              />
            </InputGroup>
            <ToggleGroup<KnowledgeNodeKind>
              aria-label={t("show")}
              multiple
              value={kinds}
              onValueChange={(next) =>
                setKinds(next.length ? [...next] : ["note"])
              }
            >
              {KINDS.map((kind) => (
                <ToggleGroupItem
                  key={kind}
                  value={kind}
                  variant="outline"
                  size="sm"
                >
                  {t(`kinds.${kind}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {focus && (
              <div className="flex items-center gap-2 sm:ms-auto">
                <span
                  id="graph-depth"
                  className="text-sm text-muted-foreground"
                >
                  {t("depth")}
                </span>
                <SegmentedControl
                  aria-labelledby="graph-depth"
                  value={depth}
                  onValueChange={(next) => next && setDepth(next as Depth)}
                >
                  <SegmentedControlIndicator />
                  {(["1", "2", "3", "all"] as const).map((d) => (
                    <SegmentedControlItem key={d} value={d}>
                      {d === "all" ? t("all") : d}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
              </div>
            )}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <Card size="sm">
              <CardContent>
                <KnowledgeGraph
                  nodes={[...graph.nodes]}
                  edges={[...graph.edges]}
                  kinds={kinds}
                  query={query}
                  selectedId={selected}
                  focusId={focus && depth !== "all" ? focus : null}
                  depth={Number(depth) || undefined}
                  onSelect={setSelected}
                  onDeselect={() => setSelected(null)}
                  onOpen={open}
                  text={text}
                  aria-label={t("label", { count: pages })}
                  className="h-[min(640px,calc(100svh-320px))] min-h-80"
                />
              </CardContent>
            </Card>
            <Card size="sm">
              {node ? (
                <>
                  <CardHeader>
                    <CardTitle>{node.label}</CardTitle>
                    <CardDescription>
                      {text.kinds[node.kind ?? "note"]} ·{" "}
                      {t("links", { count: neighbours.length })}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-3">
                      {(node.status === "stale" || node.status === "draft") && (
                        <div className="flex gap-2">
                          <Badge
                            variant={
                              node.status === "stale" ? "warning" : "dashed"
                            }
                          >
                            {node.status === "stale" ? text.stale : text.draft}
                          </Badge>
                        </div>
                      )}
                      {neighbours.length > 0 && (
                        <ItemGroup bleed>
                          {neighbours.slice(0, 8).map((id) => (
                            <Item
                              key={id}
                              size="row"
                              render={
                                <button
                                  type="button"
                                  className="text-start"
                                  onClick={() => setSelected(id)}
                                />
                              }
                            >
                              <ItemContent>
                                <ItemTitle>{label(id)}</ItemTitle>
                                <ItemDescription>
                                  {
                                    text.kinds[
                                      graph.nodes.find((n) => n.id === id)
                                        ?.kind ?? "note"
                                    ]
                                  }
                                </ItemDescription>
                              </ItemContent>
                            </Item>
                          ))}
                        </ItemGroup>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter>
                    <div className="flex flex-wrap gap-2">
                      {graph.hrefs?.[node.id] && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => open(node.id)}
                        >
                          {t("open")}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setFocus(node.id)
                          if (depth === "all") setDepth("2")
                        }}
                      >
                        {t("focus")}
                      </Button>
                      {focus && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setFocus(null)}
                        >
                          {t("showAll")}
                        </Button>
                      )}
                    </div>
                  </CardFooter>
                </>
              ) : (
                <CardHeader>
                  <CardTitle>{t("noneTitle")}</CardTitle>
                  <CardDescription>{t("noneDescription")}</CardDescription>
                </CardHeader>
              )}
            </Card>
          </div>
          <Button
            variant="link"
            className="justify-self-start"
            render={<Link href={WIKI_PATH} />}
          >
            {t("toWiki")}
          </Button>
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the controls, the graph and the panel. */
export function GraphSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-3">
          <Skeleton shape="field" className="w-64 max-sm:w-full" />
          <Skeleton shape="pill" className="w-56" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Skeleton
            shape="field"
            className="h-[min(640px,calc(100svh-320px))] min-h-80 w-full"
          />
          <Card size="sm">
            <CardContent>
              <div className="grid gap-3">
                <Skeleton shape="line" className="h-4 w-32" />
                <Skeleton shape="line" className="h-3.5 w-full" />
                <Skeleton shape="line" className="h-3.5 w-3/4" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
