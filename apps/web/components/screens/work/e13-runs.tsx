"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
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
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Stat,
  StatDescription,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"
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
import { Facts } from "./work-parts"

// E13 · Agent runs (/runs and /runs/[id]): what Eve did in the browser on someone's behalf. The list gives each run's
// outcome, how long it took and the sites it visited; a run's page gives every event in order. Follows T28
// (OpenInstinct `tasks/(overview)` and `tasks/[sessionId]`: browser runs only, outcome, duration, sites, events);
// ours: the week's figures over the list, a filter on what needs the person, and a run that stopped for a sign-in
// says so first, with the one thing to do.

export type RunOutcome = "succeeded" | "needs-you" | "failed" | "running"

export type AgentRun = {
  id: string
  title: string
  startedAt: string
  duration: string
  outcome: RunOutcome
  sites: readonly string[]
  askedBy: string
  channel: string
}

export type RunStats = {
  runs: number
  successRate: string
  medianDuration: string
  needsYou: number
}

export type RunFilter = "all" | "needs-you" | "failed"

export type RunEvent = {
  id: string
  at: string
  kind: "open" | "click" | "type" | "read" | "download" | "wait" | "error"
  title: string
  detail?: string
  state?: "waiting" | "failed"
}

export function RunsView({
  runs,
  stats,
  filter = "all",
  error,
  onFilterChange,
  onOpen,
  onAskEve,
  onRetry,
}: {
  runs: readonly AgentRun[]
  stats?: RunStats
  filter?: RunFilter
  error?: ScreenError
  onFilterChange?: (filter: RunFilter) => void
  onOpen?: (id: string) => void
  onAskEve?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E13")
  const empty = runs.length === 0 && !error
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="globe"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onAskEve}>
              <Icon name="sparkles" />
              {t("askEve")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6">
          {stats && (
            <StatGroup aria-label={t("week")}>
              <Stat size="sm">
                <StatLabel>{t("stat.runs")}</StatLabel>
                <StatValue>{stats.runs}</StatValue>
                <StatDescription>{t("stat.thisWeek")}</StatDescription>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t("stat.success")}</StatLabel>
                <StatValue>{stats.successRate}</StatValue>
                <StatDescription>{t("stat.finished")}</StatDescription>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t("stat.duration")}</StatLabel>
                <StatValue>{stats.medianDuration}</StatValue>
                <StatDescription>{t("stat.median")}</StatDescription>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t("stat.needsYou")}</StatLabel>
                <StatValue>{stats.needsYou}</StatValue>
                <StatDescription>{t("stat.waiting")}</StatDescription>
              </Stat>
            </StatGroup>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as RunFilter)
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">
                {t("all")}
              </SegmentedControlItem>
              <SegmentedControlItem value="needs-you">
                {t("needsYou")}
              </SegmentedControlItem>
              <SegmentedControlItem value="failed">
                {t("failed")}
              </SegmentedControlItem>
            </SegmentedControl>
            <span className="text-sm text-muted-foreground">
              {t("count", { count: runs.length })}
            </span>
          </div>
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("run")}</TableHead>
                  <TableHead>{t("started")}</TableHead>
                  <TableHead numeric>{t("duration")}</TableHead>
                  <TableHead>{t("outcome")}</TableHead>
                  <TableHead>{t("sites")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell ink>
                      <div className="grid max-w-96 min-w-0 justify-items-start gap-0.5">
                        <Button
                          variant="link-plain"
                          size="inline"
                          onClick={() => onOpen?.(run.id)}
                          className="max-w-full"
                        >
                          <span className="min-w-0 truncate">{run.title}</span>
                        </Button>
                        <span className="text-caption text-muted-foreground">
                          {t("askedBy", {
                            name: run.askedBy,
                            channel: run.channel,
                          })}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="whitespace-nowrap">{run.startedAt}</span>
                    </TableCell>
                    <TableCell numeric>{run.duration}</TableCell>
                    <TableCell>
                      <Outcome outcome={run.outcome} />
                    </TableCell>
                    <TableCell>
                      <Sites sites={run.sites} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {runs.map((run) => (
                <Item
                  key={run.id}
                  size="row"
                  nowrap
                  render={
                    <button
                      type="button"
                      className="text-start"
                      onClick={() => onOpen?.(run.id)}
                    />
                  }
                >
                  <ItemContent>
                    <ItemTitle>
                      <span className="min-w-0 truncate">{run.title}</span>
                    </ItemTitle>
                    <ItemDescription>
                      {run.startedAt} · {run.duration} · {run.sites[0]}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Outcome outcome={run.outcome} />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
        </div>
      )}
    </ScreenPage>
  )
}

function Outcome({ outcome }: { outcome: RunOutcome }) {
  const t = useTranslations("Screens.E13")
  const variant =
    outcome === "succeeded"
      ? "success"
      : outcome === "needs-you"
        ? "warning"
        : outcome === "failed"
          ? "destructive"
          : "info"
  return <Badge variant={variant}>{t(`outcomes.${outcome}`)}</Badge>
}

function Sites({ sites }: { sites: readonly string[] }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      {sites[0]}
      {sites.length > 1 && <Badge variant="outline">+{sites.length - 1}</Badge>}
    </span>
  )
}

const EVENT_ICON: Record<RunEvent["kind"], IconName> = {
  open: "globe",
  click: "mouse-pointer",
  type: "keyboard",
  read: "text-search",
  download: "download",
  wait: "lock",
  error: "circle-alert",
}

/** One run: what stopped it first, then every event beside the summary. */
export function RunDetailView({
  run,
  events,
  error,
  onBack,
  onSignIn,
  onStop,
  onRetry,
  canSignIn = true,
  canStop = true,
  pending = false,
}: {
  run: AgentRun
  events: readonly RunEvent[]
  error?: ScreenError
  /** The reader may sign in where the run waits: they asked for it, and it runs in a browser of theirs. */
  canSignIn?: boolean
  /** The reader may stop the run: they asked for it. */
  canStop?: boolean
  /** A stop or a sign-in is on its way. */
  pending?: boolean
  onBack?: () => void
  onSignIn?: () => void
  onStop?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E13")
  const waiting = events.find((event) => event.state === "waiting")
  return (
    <ScreenPage
      title={run.title}
      description={
        error
          ? undefined
          : t("askedBy", { name: run.askedBy, channel: run.channel })
      }
      back={
        <Button variant="link-plain" size="inline" onClick={onBack}>
          <Icon name="arrow-left" />
          {t("allRuns")}
        </Button>
      }
      badges={error ? undefined : <Outcome outcome={run.outcome} />}
      actions={
        !error &&
        canStop &&
        (run.outcome === "needs-you" || run.outcome === "running") ? (
          <Button variant="outline" onClick={onStop} disabled={pending}>
            <Icon name="circle-x" />
            {t("stop")}
          </Button>
        ) : undefined
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("detailErrorTitle")}
        />
      ) : (
        <div className="grid gap-6">
          {run.outcome === "needs-you" && waiting && (
            <Alert variant="warning" live>
              <Icon name="lock" />
              <AlertTitle>
                {t("signInTitle", {
                  site: waiting.detail ?? run.sites[0] ?? "",
                })}
              </AlertTitle>
              <AlertDescription>{t("signInDescription")}</AlertDescription>
              {canSignIn && (
                <AlertAction>
                  <Button onClick={onSignIn} disabled={pending}>
                    <Icon name="key" />
                    {t("signIn")}
                  </Button>
                </AlertAction>
              )}
            </Alert>
          )}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("events")}</CardTitle>
                <CardDescription>
                  {t("eventsCount", { count: events.length })}
                </CardDescription>
              </CardHeader>
              <ItemGroup bleed>
                {events.map((event) => (
                  <Item
                    key={event.id}
                    size="row"
                    nowrap
                    tone={
                      event.state === "waiting"
                        ? "warning"
                        : event.state === "failed"
                          ? "danger"
                          : undefined
                    }
                  >
                    <ItemMedia variant="icon">
                      <Icon name={EVENT_ICON[event.kind]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{event.title}</ItemTitle>
                      {event.detail && (
                        <ItemDescription>{event.detail}</ItemDescription>
                      )}
                    </ItemContent>
                    <ItemActions>
                      {event.state && (
                        <Badge
                          variant={
                            event.state === "waiting"
                              ? "warning"
                              : "destructive"
                          }
                        >
                          {t(`eventState.${event.state}`)}
                        </Badge>
                      )}
                      <span className="font-mono text-caption text-muted-foreground tabular-nums">
                        {event.at}
                      </span>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </Card>
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("summary")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Facts
                  items={[
                    { label: t("started"), value: run.startedAt },
                    { label: t("duration"), value: run.duration },
                    { label: t("steps"), value: events.length },
                    {
                      label: t("outcome"),
                      value: t(`outcomes.${run.outcome}`),
                    },
                  ]}
                />
              </CardContent>
              <div className="grid gap-2">
                <span className="text-sm text-muted-foreground">
                  {t("sitesVisited")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {run.sites.map((site) => (
                    <Badge key={site} variant="outline">
                      <Icon name="globe" />
                      {site}
                    </Badge>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the list: four figures, the filter, six rows. */
export function RunsSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid gap-6">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="grid gap-1.5">
              <Skeleton shape="line" className="h-3.5 w-24" />
              <Skeleton shape="line" className="h-6 w-16" />
              <Skeleton shape="line" className="h-3.5 w-20" />
            </div>
          ))}
        </div>
        <Skeleton shape="pill" className="w-64" />
        <Card size="sm">
          <ItemGroup bleed>
            {Array.from({ length: 6 }, (_, i) => (
              <Item key={i} size="row">
                <ItemContent>
                  <div className="flex items-center gap-4">
                    <Skeleton shape="line" className="h-3.5 flex-[2]" />
                    <Skeleton
                      shape="line"
                      className="h-3.5 w-24 max-md:hidden"
                    />
                    <Skeleton
                      shape="line"
                      className="h-3.5 w-16 max-md:hidden"
                    />
                    <Skeleton
                      shape="line"
                      className="h-3.5 flex-1 max-md:hidden"
                    />
                  </div>
                </ItemContent>
                <ItemActions>
                  <Skeleton shape="pill" className="h-5 w-20" />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}

/** The shape of a run: the way back, the head, the events beside the summary. */
export function RunDetailSkeleton() {
  return (
    <ScreenPageSkeleton actions={1} back badges>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <Card size="sm">
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-5 w-24" />
            <Skeleton shape="line" className="h-3.5 w-16" />
          </div>
          <div className="grid gap-5">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton shape="box" className="size-8" />
                <Skeleton shape="line" className="h-3.5 flex-1" />
                <Skeleton shape="line" className="h-3.5 w-16" />
              </div>
            ))}
          </div>
        </Card>
        <Card size="sm">
          <Skeleton shape="line" className="h-5 w-24" />
          <div className="grid gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} shape="line" className="h-3.5 w-48" />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton shape="pill" className="h-6 w-36" />
            <Skeleton shape="pill" className="h-6 w-28" />
          </div>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
