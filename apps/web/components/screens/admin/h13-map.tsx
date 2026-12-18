"use client"

import { useMemo, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { AgentExternalLink } from "@eve-super-agent/ui/components/agent-link"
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
  ItemActions,
  ItemContent,
  ItemDescription,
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
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eve-super-agent/ui/components/toggle-group"

import { useNarrow } from "@/components/blocks/_shared/use-narrow"
import { useRouter } from "@/i18n/navigation"
import {
  moduleNode,
  SCREENS,
  screenHref,
  screenNode,
  templateMap,
  templatesOf,
  TEMPLATES,
  type ScreenId,
  type ScreenState,
  type TemplateMapNode,
} from "@/lib/templates/catalogue"

import { useGraphText } from "../knowledge/wiki-parts"

// H13 · Map: the templates, the modules and our screens as one graph, drawn by the kit's KnowledgeGraph (the same
// primitive as the wiki graph, N10). A template is a square joined to its module (a diamond, dashed) and to the
// screens that come from it (circles); a screen several templates feed sits between them, so the map shows where the
// templates meet. A screen not in the app yet has a ring. Choosing a node lights its neighbours, and the panel beside
// it says what it is and lists them, each one a step further; "Only this" keeps its neighbourhood alone.

/** Which shape stands for what: templates are the graph's documents, modules its tags, screens its notes. */
const KIND: Record<TemplateMapNode["kind"], KnowledgeNodeKind> = {
  template: "document",
  module: "tag",
  screen: "note",
}
const SHOW: readonly KnowledgeNodeKind[] = ["document", "tag", "note"]
/** A phone's width can't hold the 81 screens legibly: the map opens on templates and modules, and the panel lists the
 * screens of the one chosen; "Our screens" brings them back. */
const SHOW_PHONE: readonly KnowledgeNodeKind[] = ["document", "tag"]

const STATE_BADGE: Record<
  ScreenState,
  "success" | "info" | "solid" | "outline"
> = {
  live: "success",
  ready: "info",
  drawn: "solid",
  planned: "outline",
}

type Depth = "1" | "2" | "all"

export function TemplatesMap({
  initialSelected = null,
}: {
  /** The node chosen when the map opens (a board shows one). */
  initialSelected?: string | null
}) {
  const t = useTranslations("Screens.H13")
  const h2 = useTranslations("Screens.H2")
  const graphText = useGraphText()
  const router = useRouter()
  const map = useMemo(() => templateMap(), [])
  const [query, setQuery] = useState("")
  const phone = useNarrow()
  const [picked, setKinds] = useState<KnowledgeNodeKind[] | null>(
    initialSelected?.startsWith("s:") ? [...SHOW] : null
  )
  const kinds = picked ?? [...(phone ? SHOW_PHONE : SHOW)]
  const [selected, setSelected] = useState<string | null>(initialSelected)
  const [focus, setFocus] = useState<string | null>(null)
  const [depth, setDepth] = useState<Depth>("all")

  const byId = useMemo(
    () => new Map(map.nodes.map((node) => [node.id, node])),
    [map]
  )
  const label = (node: TemplateMapNode) =>
    node.kind === "template"
      ? `${node.template.id} ${node.template.name}`
      : node.kind === "module"
        ? h2(`modules.${node.module}.name`)
        : `${node.screen} ${t(`screens.${node.screen}`)}`
  const nodes = map.nodes.map((node) => ({
    id: node.id,
    label: label(node),
    kind: KIND[node.kind],
    status:
      node.kind === "screen" && SCREENS[node.screen].state !== "live"
        ? ("draft" as const)
        : undefined,
  }))
  const text = {
    ...graphText,
    kinds: {
      document: t("map.kinds.template"),
      tag: t("map.kinds.module"),
      note: t("map.kinds.screen"),
    },
    draft: t("map.notInApp"),
  }
  const node = selected ? byId.get(selected) : undefined
  const choose = (id: string) => {
    setSelected(id)
    // A screen chosen from the panel while screens are hidden: show them, or the map would light nothing.
    if (byId.get(id)?.kind === "screen" && !kinds.includes("note"))
      setKinds([...kinds, "note"])
  }
  const open = (id: string) => {
    const target = byId.get(id)
    if (target?.kind !== "screen") return
    const href = screenHref(target.screen)
    if (href) router.push(href)
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <InputGroup className="max-w-xs max-md:max-w-none max-md:basis-full">
          <InputGroupAddon>
            <InputGroupText>
              <Icon name="search" />
            </InputGroupText>
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={t("map.find")}
            placeholder={t("map.find")}
            value={query}
            onValueChange={setQuery}
          />
        </InputGroup>
        <ToggleGroup<KnowledgeNodeKind>
          aria-label={t("map.show")}
          multiple
          value={kinds}
          onValueChange={(next) =>
            setKinds(next.length ? [...next] : ["document"])
          }
        >
          {SHOW.map((kind) => (
            <ToggleGroupItem
              key={kind}
              value={kind}
              variant="outline"
              size="sm"
            >
              {t(`map.show${kind}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {focus && (
          <div className="flex items-center gap-2 md:ms-auto">
            <span id="h13-depth" className="text-sm text-muted-foreground">
              {t("map.depth")}
            </span>
            <SegmentedControl
              aria-labelledby="h13-depth"
              value={depth}
              onValueChange={(next) => next && setDepth(next as Depth)}
            >
              <SegmentedControlIndicator />
              {(["1", "2", "all"] as const).map((d) => (
                <SegmentedControlItem key={d} value={d}>
                  {d === "all" ? t("map.all") : d}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card size="sm">
          <CardContent>
            <KnowledgeGraph
              nodes={nodes}
              edges={map.edges}
              kinds={kinds}
              query={query}
              selectedId={selected}
              focusId={focus && depth !== "all" ? focus : null}
              depth={Number(depth) || undefined}
              onSelect={choose}
              onDeselect={() => setSelected(null)}
              onOpen={open}
              text={text}
              aria-label={t("map.label", {
                templates: TEMPLATES.length,
                screens: map.nodes.filter((n) => n.kind === "screen").length,
              })}
              className="h-[min(680px,calc(100svh-300px))] min-h-96 max-md:h-88 max-md:min-h-0"
            />
          </CardContent>
        </Card>
        <Card size="sm">
          {node ? (
            <NodePanel
              node={node}
              label={label}
              onChoose={choose}
              onOpen={open}
              focused={focus === node.id && depth !== "all"}
              onFocus={() => {
                setFocus(node.id)
                setDepth("1")
              }}
              onShowAll={() => setDepth("all")}
            />
          ) : (
            <CardHeader>
              <CardTitle>{t("map.noneTitle")}</CardTitle>
              <CardDescription>
                <span className="block">{t("map.noneDescription")}</span>
                <span className="mt-2 block">{t("map.legend")}</span>
              </CardDescription>
            </CardHeader>
          )}
        </Card>
      </div>
    </div>
  )
}

/** The panel beside the map: what the chosen node is, and the nodes it joins, each one a click away. */
function NodePanel({
  node,
  label,
  onChoose,
  onOpen,
  focused,
  onFocus,
  onShowAll,
}: {
  node: TemplateMapNode
  label: (node: TemplateMapNode) => string
  onChoose: (id: string) => void
  onOpen: (id: string) => void
  focused: boolean
  onFocus: () => void
  onShowAll: () => void
}) {
  const t = useTranslations("Screens.H13")
  const h2 = useTranslations("Screens.H2")

  const screenRow = (id: ScreenId) => (
    <Item
      key={id}
      size="row"
      render={
        <button
          type="button"
          className="text-start"
          onClick={() => onChoose(screenNode(id))}
        />
      }
    >
      <ItemContent className="min-w-0">
        <ItemTitle>
          <span className="font-mono text-muted-foreground">{id}</span>
          {t(`screens.${id}`)}
        </ItemTitle>
        <ItemDescription>{SCREENS[id].where}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Badge variant={STATE_BADGE[SCREENS[id].state]} size="sm">
          {t(`state.${SCREENS[id].state}`)}
        </Badge>
      </ItemActions>
    </Item>
  )
  const templateRow = (id: string, name: string, line: string) => (
    <Item
      key={id}
      size="row"
      render={
        <button
          type="button"
          className="text-start"
          onClick={() => onChoose(id)}
        />
      }
    >
      <ItemContent className="min-w-0">
        <ItemTitle>
          <span className="font-mono text-muted-foreground">{id}</span>
          {name}
        </ItemTitle>
        <ItemDescription>{line}</ItemDescription>
      </ItemContent>
    </Item>
  )

  let kindLine: string
  let description: string
  let listTitle: string
  let rows: ReactNode[]
  let external: { href: string; name: string } | undefined
  let href: string | undefined
  if (node.kind === "template") {
    const tpl = node.template
    kindLine = t("map.kinds.template")
    description = t(`templates.${tpl.id}.summary`)
    listTitle = t("map.itsScreens", { count: tpl.screens.length })
    rows = [
      <Item
        key="module"
        size="row"
        render={
          <button
            type="button"
            className="text-start"
            onClick={() => onChoose(moduleNode(tpl.module))}
          />
        }
      >
        <ItemContent className="min-w-0">
          <ItemTitle>{h2(`modules.${tpl.module}.name`)}</ItemTitle>
          <ItemDescription>{t("map.kinds.module")}</ItemDescription>
        </ItemContent>
      </Item>,
      ...tpl.screens.map(screenRow),
    ]
    external = { href: tpl.url, name: tpl.name }
  } else if (node.kind === "module") {
    const members = TEMPLATES.filter((tpl) => tpl.module === node.module)
    kindLine = t("map.kinds.module")
    description = h2(`modules.${node.module}.description`)
    listTitle = t("map.itsTemplates", { count: members.length })
    rows = members.map((tpl) =>
      templateRow(tpl.id, tpl.name, t(`templates.${tpl.id}.summary`))
    )
  } else {
    const from = templatesOf(node.screen)
    const screen = SCREENS[node.screen]
    kindLine = t("map.kinds.screen")
    description = `${screen.where} · ${t(`state.${screen.state}`)}`
    listTitle = t("map.comesFrom", { count: from.length })
    rows = from.map((tpl) =>
      templateRow(tpl.id, tpl.name, t(`templates.${tpl.id}.summary`))
    )
    href = screenHref(node.screen)
  }

  return (
    <>
      <CardHeader>
        <CardTitle>{label(node)}</CardTitle>
        <CardDescription>
          <span className="block">{kindLine}</span>
          <span className="block">{description}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2">
          <h3 className="m-0 eyebrow">{listTitle}</h3>
          {node.kind === "screen" && rows.length > 1 && (
            <p className="m-0 text-sm text-muted-foreground">
              {t("map.meet", { count: rows.length })}
            </p>
          )}
          {/* Its own list, not ItemGroup: in a group a row is a listitem, and a row that is a button must stay one. */}
          <ul className="-mx-4 my-0 grid list-none p-0">
            {rows.map((row, i) => (
              <li key={i}>{row}</li>
            ))}
          </ul>
          {node.kind === "template" && (
            <>
              <h3 className="m-0 mt-2 eyebrow">{t("whatWeChange")}</h3>
              <p className="m-0 text-sm">
                {t(`templates.${node.template.id}.change`)}
              </p>
            </>
          )}
        </div>
      </CardContent>
      <CardFooter>
        <div className="flex flex-wrap gap-2">
          {href && (
            <Button variant="outline" size="sm" onClick={() => onOpen(node.id)}>
              {t("map.open")}
            </Button>
          )}
          {external && (
            <AgentExternalLink
              href={external.href}
              variant="outline"
              size="sm"
              aria-label={t("openTemplate", { name: external.name })}
            >
              <Icon name="external-link" />
              {t("map.template")}
            </AgentExternalLink>
          )}
          {focused ? (
            <Button variant="ghost" size="sm" onClick={onShowAll}>
              {t("map.showAll")}
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={onFocus}>
              {t("map.focus")}
            </Button>
          )}
        </div>
      </CardFooter>
    </>
  )
}
