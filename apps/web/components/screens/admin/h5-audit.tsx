"use client"

import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ListCardSkeleton, Notice, Who } from "./admin-parts"

// H5 · Audit trail (/admin/audit): every change made in the workspace, by a person or by Eve on someone's behalf,
// newest first, with Undo where the change can be reversed. Ours, after ui-agent's provenance (every agent change
// carries who asked for it): no template keeps a trail on a page. Undo of an agent change goes through the same
// confirmation as any irreversible change (H6) when undoing it deletes something.

export type AuditEvent = {
  id: string
  when: string
  /** The moment, in ISO form, for the export. */
  at?: string
  who: { name: string; agent?: boolean }
  /** For Eve's changes: the person it acted for. */
  onBehalfOf?: string
  kind?: "change" | "signin"
  change: string
  where: string
  /** `none`: not a change (a sign-in), so nothing to undo or say. */
  undo: "available" | "undone" | "never" | "none"
}

export type AuditFilter = "all" | "agent" | "people" | "signins"
export type AuditRange = "today" | "7d" | "30d" | "all"

/** The next period out, offered when one is empty. */
const WIDER: Partial<Record<AuditRange, AuditRange>> = {
  today: "7d",
  "7d": "30d",
  "30d": "all",
}

export function AuditView({
  events,
  filter = "all",
  range = "7d",
  query,
  filtered,
  undone,
  undoing,
  failure,
  error,
  onFilterChange,
  onRangeChange,
  onSearch,
  onClearFilters,
  onUndo,
  onExport,
  onRetry,
}: {
  events: readonly AuditEvent[]
  filter?: AuditFilter
  range?: AuditRange
  /** The search's words, when the page holds them. */
  query?: string
  /** The period has events, but none matches the filter or the search. */
  filtered?: boolean
  /** The change just undone: the page says so. */
  undone?: string
  /** The event whose undo is on its way. */
  undoing?: string
  /** A message key (Screens.H5.errors) when an undo did not go through. */
  failure?: string | null
  error?: ScreenError
  onFilterChange?: (filter: AuditFilter) => void
  onRangeChange?: (range: AuditRange) => void
  onSearch?: (query: string) => void
  onClearFilters?: () => void
  onUndo?: (id: string) => void
  /** Without it the page has no Export. */
  onExport?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H5")
  const empty = events.length === 0 && !error
  const wider = WIDER[range]
  const ranges = (["today", "7d", "30d", "all"] as const).map((value) => ({
    value,
    label: t(`range.${value}`),
  }))
  const who = (event: AuditEvent) =>
    event.who.agent && event.onBehalfOf
      ? t("eveFor", { name: event.onBehalfOf })
      : event.who.name
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        onExport && (
          <Button
            variant="outline"
            onClick={onExport}
            disabled={events.length === 0}
          >
            <Icon name="download" />
            {t("export")}
          </Button>
        )
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as AuditFilter)
              }
              className="max-md:w-full"
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">
                {t("all")}
              </SegmentedControlItem>
              <SegmentedControlItem value="agent">
                {t("agent")}
              </SegmentedControlItem>
              <SegmentedControlItem value="people">
                {t("people")}
              </SegmentedControlItem>
              <SegmentedControlItem value="signins">
                {t("signins")}
              </SegmentedControlItem>
            </SegmentedControl>
            <div className="flex min-w-0 flex-1 flex-wrap gap-3 max-md:basis-full">
              <Input
                type="search"
                aria-label={t("search")}
                placeholder={t("search")}
                value={query}
                onValueChange={(value) => onSearch?.(value)}
                className="min-w-0 flex-1 max-md:basis-full"
              />
              <Select
                items={ranges}
                value={range}
                onValueChange={(next) =>
                  next && onRangeChange?.(next as AuditRange)
                }
              >
                <SelectTrigger
                  aria-label={t("rangeLabel")}
                  className="w-40 flex-none max-md:w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ranges.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {undone && (
            <Notice tone="success" icon="rotate-ccw" title={t("undoneTitle")}>
              {t("undoneDescription", { change: undone })}
            </Notice>
          )}
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>
                {t.has(`errors.${failure}`)
                  ? t(`errors.${failure}`)
                  : t("errors.generic")}
              </AlertDescription>
            </Alert>
          )}
          {empty && filtered ? (
            <ScreenEmpty
              icon="search"
              title={t("nomatchTitle")}
              description={t("nomatchDescription")}
              action={
                <Button variant="outline" onClick={onClearFilters}>
                  {t("clear")}
                </Button>
              }
            />
          ) : empty ? (
            <ScreenEmpty
              icon="rows-3"
              title={t(`emptyTitle.${range}`)}
              description={
                wider ? t("emptyDescription") : t("emptyDescriptionAll")
              }
              action={
                wider && (
                  <Button
                    variant="outline"
                    onClick={() => onRangeChange?.(wider)}
                  >
                    {t(`emptyAction.${range}`)}
                  </Button>
                )
              }
            />
          ) : (
            <>
              <Card size="sm" className="max-md:hidden">
                <Table aria-label={t("title")} appearance="card">
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("when")}</TableHead>
                      <TableHead>{t("who")}</TableHead>
                      <TableHead>{t("change")}</TableHead>
                      <TableHead>{t("where")}</TableHead>
                      <TableHead>
                        <span className="sr-only">{t("undo")}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell className="whitespace-nowrap">
                          {event.when}
                        </TableCell>
                        <TableCell>
                          <Who name={who(event)} agent={event.who.agent} />
                        </TableCell>
                        <TableCell ink>{event.change}</TableCell>
                        <TableCell>{event.where}</TableCell>
                        <TableCell>
                          <UndoCell
                            event={event}
                            pending={undoing === event.id}
                            onUndo={onUndo}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
              <Card size="sm" className="md:hidden">
                <ItemGroup bleed>
                  {events.map((event) => (
                    <Item key={event.id} size="row">
                      <ItemContent>
                        <ItemTitle>{event.change}</ItemTitle>
                        <ItemDescription>
                          {event.when} · {who(event)} · {event.where}
                        </ItemDescription>
                      </ItemContent>
                      {event.undo !== "none" && (
                        <ItemActions>
                          <UndoCell
                            event={event}
                            pending={undoing === event.id}
                            onUndo={onUndo}
                          />
                        </ItemActions>
                      )}
                    </Item>
                  ))}
                </ItemGroup>
              </Card>
            </>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

function UndoCell({
  event,
  pending,
  onUndo,
}: {
  event: AuditEvent
  pending?: boolean
  onUndo?: (id: string) => void
}) {
  const t = useTranslations("Screens.H5")
  if (event.undo === "none") return null
  if (event.undo === "undone")
    return <Badge variant="success">{t("wasUndone")}</Badge>
  if (event.undo === "never")
    return <Badge variant="solid">{t("cannotUndo")}</Badge>
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={t("undoName", { change: event.change })}
      pending={pending}
      onClick={() => onUndo?.(event.id)}
    >
      <Icon name="rotate-ccw" />
      {t("undo")}
    </Button>
  )
}

/** The shape of the loaded page: the head, the filters, eight events. */
export function AuditSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton shape="pill" className="w-80 max-md:w-full" />
          <Skeleton
            shape="field"
            className="min-w-0 flex-1 max-md:basis-full"
          />
          <Skeleton shape="field" className="w-40 max-md:w-full" />
        </div>
        <ListCardSkeleton rows={8} cells={4} />
      </div>
    </ScreenPageSkeleton>
  )
}
