"use client"

import { useTranslations } from "next-intl"
import { AgentExternalLink } from "@eve-super-agent/ui/components/agent-link"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eve-super-agent/ui/components/tabs"

import { Link } from "@/i18n/navigation"
import {
  MODULE_ORDER,
  SCREENS,
  screenHref,
  TEMPLATES,
  type EveTemplate,
  type ScreenId,
  type ScreenState,
} from "@/lib/templates/catalogue"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { TemplatesMap } from "./h13-map"

// H13 · Eve templates (/admin/templates): where each Eve template lives in this app, for whoever builds the product.
// Ours (owner request, 18 December): no template explains itself against another app. One card per template, grouped
// by the module of H2 that took most of it: what the template does, its channels, the screens of ours that come from
// it with how far each is built, and what we do differently. The facts are in lib/templates/catalogue.ts.

export type TemplateFilter = "all" | "web" | "channels"
export type TemplatesTab = "map" | "list"

const STATE_BADGE: Record<
  ScreenState,
  "success" | "info" | "solid" | "outline"
> = {
  live: "success",
  ready: "info",
  drawn: "solid",
  planned: "outline",
}

const SURFACE_BADGE = {
  web: "info",
  channels: "solid",
  showcase: "outline",
} as const

/** The templates a filter and a search keep, in the catalogue's order. */
export function filterTemplates(
  filter: TemplateFilter,
  query: string,
  text: (template: EveTemplate) => string
) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return TEMPLATES.filter(
    (template) =>
      (filter === "all" || template.surface === filter) &&
      words.every((word) => text(template).toLowerCase().includes(word))
  )
}

export function TemplatesView({
  view = "map",
  filter = "all",
  query = "",
  selected = null,
  boards,
  error,
  onFilterChange,
  onSearch,
  onRetry,
  onViewChange,
}: {
  filter?: TemplateFilter
  query?: string
  /** The boards answer here (development, or EVE_BOARDS=1): a drawn screen's row leads to its board. */
  boards?: boolean
  error?: ScreenError
  onFilterChange?: (filter: TemplateFilter) => void
  onSearch?: (query: string) => void
  onRetry?: () => void
  /** Map or the list of cards (`?view=list`). */
  view?: TemplatesTab
  /** The node chosen on the map when it opens (a board shows one). */
  selected?: string | null
  onViewChange?: (view: TemplatesTab) => void
}) {
  const t = useTranslations("Screens.H13")
  const h2 = useTranslations("Screens.H2")
  const screenName = (id: ScreenId) => t(`screens.${id}`)
  // What the search reads: the number, the name, both sentences, the channels and the screens.
  const text = (template: EveTemplate) =>
    [
      template.id,
      template.name,
      t(`templates.${template.id}.summary`),
      t(`templates.${template.id}.change`),
      ...template.channels.map((c) => t(`channel.${c}`)),
      ...template.screens.flatMap((id) => [id, screenName(id)]),
    ].join(" ")
  const shown = filterTemplates(filter, query, text)
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      badges={
        <Badge variant="outline">
          {t("count", { count: TEMPLATES.length })}
        </Badge>
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <Tabs
          value={view}
          onValueChange={(next) => onViewChange?.(next as TemplatesTab)}
        >
          <TabsList variant="line" indicator="underline">
            <TabsTrigger value="map">{t("tabs.map")}</TabsTrigger>
            <TabsTrigger value="list">{t("tabs.list")}</TabsTrigger>
          </TabsList>
          <TabsContent value="map">
            <TemplatesMap initialSelected={selected} />
          </TabsContent>
          <TabsContent value="list">
            <div className="grid gap-8">
              <Alert variant="primary" appearance="outline">
                <Icon name="circle-help" />
                <AlertTitle>{t("guideTitle")}</AlertTitle>
                <AlertDescription>
                  <span className="block">{t("guideModules")}</span>
                  <span className="block">{t("guideStates")}</span>
                  <span className="block">{t("guideCopy")}</span>
                </AlertDescription>
              </Alert>
              <div className="grid gap-6">
                <div className="flex flex-wrap items-center gap-3">
                  <SegmentedControl
                    aria-label={t("filter")}
                    value={filter}
                    onValueChange={(next) =>
                      next && onFilterChange?.(next as TemplateFilter)
                    }
                    className="max-md:w-full"
                  >
                    <SegmentedControlIndicator />
                    <SegmentedControlItem value="all">
                      {t("show.all")}
                    </SegmentedControlItem>
                    <SegmentedControlItem value="web">
                      {t("show.web")}
                    </SegmentedControlItem>
                    <SegmentedControlItem value="channels">
                      {t("show.channels")}
                    </SegmentedControlItem>
                  </SegmentedControl>
                  <Input
                    type="search"
                    aria-label={t("search")}
                    placeholder={t("search")}
                    value={query}
                    onValueChange={(value) => onSearch?.(value)}
                    className="min-w-0 flex-1 max-md:basis-full md:max-w-80"
                  />
                  <p
                    aria-live="polite"
                    className="m-0 text-sm text-muted-foreground md:ms-auto"
                  >
                    {t("shown", { count: shown.length })}
                  </p>
                </div>
                {shown.length === 0 ? (
                  <ScreenEmpty
                    icon="search"
                    title={t("nomatchTitle")}
                    description={t("nomatchDescription")}
                    action={
                      <Button
                        variant="outline"
                        onClick={() => {
                          onSearch?.("")
                          onFilterChange?.("all")
                        }}
                      >
                        {t("clear")}
                      </Button>
                    }
                  />
                ) : (
                  MODULE_ORDER.map((module) => {
                    const group = shown.filter((tpl) => tpl.module === module)
                    if (group.length === 0) return null
                    return (
                      <section
                        key={module}
                        aria-labelledby={`h13-${module}`}
                        className="grid gap-4"
                      >
                        <div className="grid gap-1">
                          <h2 id={`h13-${module}`} className="m-0 eyebrow">
                            {h2(`modules.${module}.name`)}
                          </h2>
                          <p className="m-0 text-sm text-muted-foreground">
                            {t("moduleLine", {
                              description: h2(`modules.${module}.description`),
                              count: group.length,
                            })}
                          </p>
                        </div>
                        <div className="grid gap-4 lg:grid-cols-2">
                          {group.map((template) => (
                            <TemplateCard
                              key={template.id}
                              template={template}
                              boards={boards}
                            />
                          ))}
                        </div>
                      </section>
                    )
                  })
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </ScreenPage>
  )
}

// The rows of a card are a list of their own, not an ItemGroup: in a group a row is a listitem, and a row that is a
// link must stay a link.
function TemplateCard({
  template,
  boards,
}: {
  template: EveTemplate
  boards?: boolean
}) {
  const t = useTranslations("Screens.H13")
  const where = (id: ScreenId) => {
    const screen = SCREENS[id]
    if (screen.kind === "channel")
      return t("channelMessage", { channel: t(`channel.${screen.where}`) })
    if (screen.kind === "part") return t("partOf", { route: screen.where })
    return screen.where
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span className="font-mono text-muted-foreground">{template.id}</span>{" "}
          {template.name}
        </CardTitle>
        <CardDescription>
          {t(`templates.${template.id}.summary`)}
        </CardDescription>
        <CardAction>
          <AgentExternalLink
            href={template.url}
            variant="ghost"
            size="icon-sm"
            aria-label={t("openTemplate", { name: template.name })}
          >
            <Icon name="external-link" />
          </AgentExternalLink>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid gap-5">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant={SURFACE_BADGE[template.surface]}>
              {t(`surface.${template.surface}`)}
            </Badge>
            {template.channels.map((c) => (
              <Badge key={c} variant="outline">
                {t(`channel.${c}`)}
              </Badge>
            ))}
          </div>
          <div className="grid gap-2">
            <h3 className="m-0 eyebrow">{t("whereHere")}</h3>
            {template.screens.length === 0 ? (
              <p className="m-0 text-sm text-muted-foreground">
                {t("noScreens")}
              </p>
            ) : (
              <ul className="-mx-3 my-0 grid list-none p-0">
                {template.screens.map((id) => {
                  const state = SCREENS[id].state
                  const href =
                    screenHref(id) ??
                    (boards && state !== "planned"
                      ? `/boards/${id}`
                      : undefined)
                  return (
                    <li key={id}>
                      <Item
                        size="xs"
                        render={href ? <Link href={href} /> : undefined}
                      >
                        <ItemContent className="min-w-0">
                          <ItemTitle>
                            <span className="font-mono text-muted-foreground">
                              {id}
                            </span>
                            <span className="truncate">
                              {t(`screens.${id}`)}
                            </span>
                          </ItemTitle>
                          <ItemDescription>{where(id)}</ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Badge variant={STATE_BADGE[state]} size="sm">
                            {t(`state.${state}`)}
                          </Badge>
                        </ItemActions>
                      </Item>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className="grid gap-2">
            <h3 className="m-0 eyebrow">{t("whatWeChange")}</h3>
            <p className="m-0 text-sm">
              {t(`templates.${template.id}.change`)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/** The shape of the loaded page: the head, the tabs, then the map's controls, the graph and its panel. */
export function TemplatesSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid gap-4">
        <div className="flex gap-6">
          <Skeleton shape="line" className="h-5 w-12" />
          <Skeleton shape="line" className="h-5 w-36" />
        </div>
        <div className="flex flex-wrap gap-3">
          <Skeleton shape="field" className="w-80 max-md:w-full" />
          <Skeleton shape="field" className="w-72 max-md:w-full" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Skeleton
            shape="block"
            className="h-[min(680px,calc(100svh-300px))] min-h-96 max-md:h-88 max-md:min-h-0"
          />
          <Skeleton shape="block" className="h-56" />
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
