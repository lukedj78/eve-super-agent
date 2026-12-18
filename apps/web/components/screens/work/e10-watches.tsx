"use client"

import { useTranslations } from "next-intl"
import { useRef, useState, useTransition } from "react"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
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

// E10 · Watches (/watches): what Eve keeps an eye on for the person (a price, a stock level, any change on a page),
// how often it looks, what it saw last, and the alerts it sent. Ours: T21 and T22 keep watches as chat tools with a
// schedule and have no page. Here a watch is set in a short form beside the list (or asked for in the chat), a
// watch that cannot reach its page says so in the list, and the last alerts stay beside it.

export type WatchKind = "price" | "stock" | "custom"

export type Watch = {
  id: string
  title: string
  site: string
  kind: WatchKind
  condition: string
  /** What Eve saw on the last check. */
  last: string
  every: string
  state: "active" | "triggered" | "paused" | "failing"
}

export type WatchAlert = {
  id: string
  title: string
  detail: string
  at: string
}

export type WatchFilter = "all" | WatchKind

export type NewWatchInput = { what: string; condition: string; every: string }
/** A new watch's answer: ok, or the key of what to say (Screens.E10.errors). */
type Create = (
  watch: NewWatchInput
) => Promise<{ ok: true } | { ok: false; error: string }>
const created: Create = async () => ({ ok: true })

export function WatchesView({
  watches,
  alerts,
  filter = "all",
  error,
  onFilterChange,
  onCreate,
  onAskEve,
  onRetry,
}: {
  watches: readonly Watch[]
  alerts: readonly WatchAlert[]
  filter?: WatchFilter
  error?: ScreenError
  onFilterChange?: (filter: WatchFilter) => void
  onCreate?: Create
  onAskEve?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E10")
  const empty = watches.length === 0 && !error
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button variant="outline" onClick={onAskEve}>
          <Icon name="sparkles" />
          {t("askEve")}
        </Button>
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <div className="grid justify-items-center">
          <ScreenEmpty
            icon="bell"
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={<NewWatch onCreate={onCreate} />}
          />
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
          <div className="grid min-w-0 gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                aria-label={t("filter")}
                value={filter}
                onValueChange={(next) =>
                  next && onFilterChange?.(next as WatchFilter)
                }
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="all">
                  {t("all")}
                </SegmentedControlItem>
                <SegmentedControlItem value="price">
                  {t("kind.price")}
                </SegmentedControlItem>
                <SegmentedControlItem value="stock">
                  {t("kind.stock")}
                </SegmentedControlItem>
                <SegmentedControlItem value="custom">
                  {t("kind.custom")}
                </SegmentedControlItem>
              </SegmentedControl>
              <span className="text-sm text-muted-foreground">
                {t("count", { count: watches.length })}
              </span>
            </div>
            <Card size="sm" className="max-md:hidden">
              <Table aria-label={t("title")} appearance="card">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("watch")}</TableHead>
                    <TableHead>{t("condition")}</TableHead>
                    <TableHead>{t("last")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {watches.map((watch) => (
                    <TableRow key={watch.id}>
                      <TableCell ink>
                        <div className="flex max-w-72 min-w-0 items-start gap-2">
                          <Icon name={KIND_ICON[watch.kind]} />
                          <div className="grid min-w-0 gap-0.5">
                            <span className="min-w-0 truncate">
                              {watch.title}
                            </span>
                            <span className="truncate text-caption text-muted-foreground">
                              {watch.site} · {watch.every}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{watch.condition}</TableCell>
                      <TableCell>{watch.last}</TableCell>
                      <TableCell>
                        <WatchState state={watch.state} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
            <Card size="sm" className="md:hidden">
              <ItemGroup bleed>
                {watches.map((watch) => (
                  <Item key={watch.id} size="row" nowrap>
                    <ItemMedia variant="icon">
                      <Icon name={KIND_ICON[watch.kind]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        <span className="min-w-0 truncate">{watch.title}</span>
                      </ItemTitle>
                      <ItemDescription>
                        {watch.condition} · {watch.last}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <WatchState state={watch.state} />
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </Card>
          </div>
          <div className="grid gap-6">
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("newTitle")}</CardTitle>
                <CardDescription>{t("newDescription")}</CardDescription>
              </CardHeader>
              <NewWatch onCreate={onCreate} />
            </Card>
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("alerts")}</CardTitle>
                <CardDescription>{t("alertsDescription")}</CardDescription>
              </CardHeader>
              {alerts.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  {t("noAlerts")}
                </span>
              ) : (
                <ItemGroup bleed>
                  {alerts.map((alert) => (
                    <Item key={alert.id} size="row" nowrap>
                      <ItemMedia variant="icon">
                        <Icon name="bell-ring" />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>{alert.title}</ItemTitle>
                        <ItemDescription>
                          {alert.detail} · {alert.at}
                        </ItemDescription>
                      </ItemContent>
                    </Item>
                  ))}
                </ItemGroup>
              )}
            </Card>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

const KIND_ICON: Record<WatchKind, IconName> = {
  price: "receipt",
  stock: "package",
  custom: "eye",
}

function NewWatch({ onCreate = created }: { onCreate?: Create }) {
  const t = useTranslations("Screens.E10")
  const form = useRef<HTMLFormElement>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const every = [
    { value: "hour", label: t("every.hour") },
    { value: "6h", label: t("every.6h") },
    { value: "day", label: t("every.day") },
  ]
  const onCondition = failure === "condition"
  return (
    <form
      ref={form}
      noValidate
      className="grid w-full gap-4 text-start"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        const data = new FormData(event.currentTarget)
        const what = String(data.get("what") ?? "").trim()
        if (!what) return setFailure("what")
        setFailure(null)
        startTransition(async () => {
          const result = await onCreate({
            what,
            condition: String(data.get("condition") ?? "").trim(),
            every: String(data.get("every") ?? "6h"),
          })
          if (!result.ok) return setFailure(result.error)
          form.current?.reset()
        })
      }}
    >
      <Field invalid={failure !== null && !onCondition}>
        <FieldLabel>{t("what")}</FieldLabel>
        <Input
          name="what"
          placeholder={t("whatPlaceholder")}
          maxLength={300}
          autoComplete="off"
          onValueChange={() => failure && setFailure(null)}
        />
        {failure && !onCondition && (
          <FieldError>{t(`errors.${failure}`)}</FieldError>
        )}
      </Field>
      <Field invalid={onCondition}>
        <FieldLabel>{t("when")}</FieldLabel>
        <Input
          name="condition"
          placeholder={t("whenPlaceholder")}
          maxLength={200}
          autoComplete="off"
        />
        {onCondition && <FieldError>{t("errors.condition")}</FieldError>}
      </Field>
      <Field>
        <FieldLabel>{t("checkEvery")}</FieldLabel>
        <Select name="every" items={every} defaultValue="6h">
          <SelectTrigger aria-label={t("checkEvery")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {every.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div>
        <Button type="submit" pending={pending}>
          <Icon name="plus" />
          {t("create")}
        </Button>
      </div>
    </form>
  )
}

function WatchState({ state }: { state: Watch["state"] }) {
  const t = useTranslations("Screens.E10")
  const variant =
    state === "active"
      ? "success"
      : state === "triggered"
        ? "info"
        : state === "failing"
          ? "destructive"
          : "outline"
  return <Badge variant={variant}>{t(`state.${state}`)}</Badge>
}

/** The shape of the loaded page: the filter, five watches, the form and the alerts beside them. */
export function WatchesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="grid gap-4">
          <Skeleton shape="pill" className="w-72" />
          <Card size="sm">
            <ItemGroup bleed>
              {Array.from({ length: 6 }, (_, i) => (
                <Item key={i} size="row">
                  <ItemContent>
                    <div className="flex items-center gap-4">
                      <Skeleton shape="line" className="h-3.5 flex-[2]" />
                      <Skeleton
                        shape="line"
                        className="h-3.5 flex-1 max-md:hidden"
                      />
                      <Skeleton
                        shape="line"
                        className="h-3.5 w-20 max-md:hidden"
                      />
                    </div>
                  </ItemContent>
                  <ItemActions>
                    <Skeleton shape="pill" className="h-5 w-16" />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
        </div>
        <div className="grid gap-6">
          <Card size="sm">
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-5 w-28" />
              <Skeleton shape="line" className="h-3.5 w-full" />
            </div>
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="grid gap-2">
                <Skeleton shape="line" className="h-3.5 w-24" />
                <Skeleton shape="field" className="w-full" />
              </div>
            ))}
            <Skeleton shape="field" className="w-36" />
          </Card>
          <Card size="sm">
            <Skeleton shape="line" className="h-5 w-28" />
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton shape="box" className="size-8" />
                <Skeleton shape="line" className="h-3.5 flex-1" />
              </div>
            ))}
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
