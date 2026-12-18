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
import {
  CodeBlock,
  CodeBlockContent,
} from "@eve-super-agent/ui/components/code-block"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@eve-super-agent/ui/components/collapsible"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Spinner } from "@eve-super-agent/ui/components/spinner"
import {
  Stat,
  StatDescription,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SectionLabel } from "./work-parts"

// E12 · Service status (/backend): is the workspace's own service up, how fast it answers, which version runs, and a
// small form to try it (statistics over a list of numbers). Follows T16 (`apps/web/app/backend/page.tsx`: service
// information and a statistics form); ours: health as a badge under the title, the figures of the last 30 days, the
// recent checks beside the form, the result as figures first with the raw answer folded, the service waking up
// (a cold start) and a try that times out drawn as states of their own.

export type ServiceHealth = "healthy" | "slow" | "down"

export type ServiceStatus = {
  health: ServiceHealth
  checkedAt: string
  version: string
  deployedOn: string
  uptime: string
  latencyP95: string
  requestsToday: string
}

export type ServiceCheck = {
  id: string
  at: string
  latency: string
  result: "ok" | "slow" | "failed"
}

export type StatsResult = {
  count: number
  mean: number
  median: number
  min: number
  max: number
  stdDev: number
}

export function ServiceStatusView({
  status,
  checks,
  values,
  result,
  waking,
  computing,
  tryFailed,
  tryError,
  error,
  onCompute,
  onOpenDocs,
  onRetry,
}: {
  /** Absent when the workspace has no service yet. */
  status?: ServiceStatus
  checks: readonly ServiceCheck[]
  values?: string
  result?: StatsResult
  /** The service is starting after a quiet spell: figures come once it answers. */
  waking?: boolean
  computing?: boolean
  /** The last try got no answer in time. */
  tryFailed?: boolean
  /** Why the numbers were refused, in the page's words. */
  tryError?: string
  error?: ScreenError
  onCompute?: (values: string) => void
  onOpenDocs?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E12")
  const empty = !status && !error && !waking
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      badges={
        status && !error ? (
          <Health status={status} waking={waking} />
        ) : undefined
      }
      actions={
        !empty ? (
          <Button variant="outline" onClick={onOpenDocs}>
            <Icon name="book-open" />
            {t("openDocs")}
          </Button>
        ) : undefined
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="plug-zap"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onOpenDocs}>
              <Icon name="book-open" />
              {t("openDocs")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6">
          {waking && (
            <Alert live>
              <Spinner />
              <AlertTitle>{t("wakingTitle")}</AlertTitle>
              <AlertDescription>{t("wakingDescription")}</AlertDescription>
            </Alert>
          )}
          {waking || !status ? (
            <FiguresSkeleton />
          ) : (
            <StatGroup aria-label={t("figures")}>
              <Stat size="sm">
                <StatLabel>{t("uptime")}</StatLabel>
                <StatValue>{status.uptime}</StatValue>
                <StatDescription>{t("last30")}</StatDescription>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t("latency")}</StatLabel>
                <StatValue>{status.latencyP95}</StatValue>
                <StatDescription>{t("lastHour")}</StatDescription>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t("requests")}</StatLabel>
                <StatValue>{status.requestsToday}</StatValue>
                <StatDescription>{t("today")}</StatDescription>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t("version")}</StatLabel>
                <StatValue>{status.version}</StatValue>
                <StatDescription>
                  {t("deployed", { date: status.deployedOn })}
                </StatDescription>
              </Stat>
            </StatGroup>
          )}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            <TryIt
              values={values}
              result={result}
              computing={computing}
              failed={tryFailed}
              invalid={tryError}
              onCompute={onCompute}
            />
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("checks")}</CardTitle>
                <CardDescription>{t("checksDescription")}</CardDescription>
              </CardHeader>
              {checks.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  {t("noChecks")}
                </span>
              ) : (
                <ItemGroup bleed>
                  {checks.map((check) => (
                    <Item key={check.id} size="xs">
                      <ItemContent>
                        <ItemTitle>{check.at}</ItemTitle>
                      </ItemContent>
                      <ItemActions>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {check.latency}
                        </span>
                        <Badge
                          variant={
                            check.result === "ok"
                              ? "success"
                              : check.result === "slow"
                                ? "warning"
                                : "destructive"
                          }
                        >
                          {t(`check.${check.result}`)}
                        </Badge>
                      </ItemActions>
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

function Health({
  status,
  waking,
}: {
  status: ServiceStatus
  waking?: boolean
}) {
  const t = useTranslations("Screens.E12")
  if (waking) return <Badge variant="info">{t("health.waking")}</Badge>
  const variant =
    status.health === "healthy"
      ? "success"
      : status.health === "slow"
        ? "warning"
        : "destructive"
  return (
    <>
      <Badge variant={variant}>
        <Icon
          name={status.health === "healthy" ? "circle-check" : "triangle-alert"}
        />
        {t(`health.${status.health}`)}
      </Badge>
      <span className="self-center text-sm text-muted-foreground">
        {t("checkedAt", { time: status.checkedAt })}
      </span>
    </>
  )
}

function TryIt({
  values = "",
  result,
  computing,
  failed,
  invalid,
  onCompute,
}: {
  values?: string
  result?: StatsResult
  computing?: boolean
  failed?: boolean
  invalid?: string
  onCompute?: (values: string) => void
}) {
  const t = useTranslations("Screens.E12")
  const figures = result
    ? ([
        ["count", result.count],
        ["mean", result.mean],
        ["median", result.median],
        ["min", result.min],
        ["max", result.max],
        ["stdDev", result.stdDev],
      ] as const)
    : []
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("tryTitle")}</CardTitle>
        <CardDescription>{t("tryDescription")}</CardDescription>
      </CardHeader>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          const field = new FormData(event.currentTarget).get("values")
          if (typeof field === "string" && field.trim())
            onCompute?.(field.trim())
        }}
      >
        <Field invalid={Boolean(invalid)}>
          <FieldLabel>{t("values")}</FieldLabel>
          <div className="flex gap-2 max-sm:flex-col">
            <Input
              name="values"
              defaultValue={values}
              placeholder={t("valuesPlaceholder")}
              className="min-w-0 flex-1"
            />
            <Button type="submit" pending={computing}>
              <Icon name="sigma" />
              {t("compute")}
            </Button>
          </div>
          <FieldDescription>{t("valuesHelp")}</FieldDescription>
          {invalid && <FieldError>{invalid}</FieldError>}
        </Field>
      </form>
      {failed ? (
        <Alert variant="destructive" inset live>
          <Icon name="circle-alert" />
          <AlertTitle>{t("tryFailedTitle")}</AlertTitle>
          <AlertDescription>{t("tryFailedDescription")}</AlertDescription>
          <AlertAction>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onCompute?.(values)}
            >
              <Icon name="refresh-cw" />
              {t("tryAgain")}
            </Button>
          </AlertAction>
        </Alert>
      ) : result ? (
        <div className="grid gap-3">
          <SectionLabel>{t("result")}</SectionLabel>
          <StatGroup aria-label={t("result")} className="[--stat-min:7rem]">
            {figures.map(([key, value]) => (
              <Stat key={key} size="xs" appearance="tile">
                <StatLabel>{t(`figure.${key}`)}</StatLabel>
                <StatValue>{value}</StatValue>
              </Stat>
            ))}
          </StatGroup>
          <Collapsible>
            <CollapsibleTrigger>{t("raw")}</CollapsibleTrigger>
            <CollapsibleContent>
              <CodeBlock variant="muted" size="sm">
                <CodeBlockContent>
                  {JSON.stringify(result, null, 2)}
                </CodeBlockContent>
              </CodeBlock>
            </CollapsibleContent>
          </Collapsible>
        </div>
      ) : (
        <CardContent>
          <span className="text-muted-foreground">{t("noResult")}</span>
        </CardContent>
      )}
    </Card>
  )
}

function FiguresSkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="grid gap-1.5">
          <Skeleton shape="line" className="h-3.5 w-24" />
          <Skeleton shape="line" className="h-6 w-20" />
          <Skeleton shape="line" className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  )
}

/** The shape of the loaded page: the health badge, four figures, the form beside the recent checks. */
export function ServiceStatusSkeleton() {
  return (
    <ScreenPageSkeleton badges>
      <div className="grid gap-6">
        <Skeleton shape="pill" className="h-6 w-56" />
        <FiguresSkeleton />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
          <Card size="sm">
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-5 w-40" />
              <Skeleton shape="line" className="h-3.5 w-72" />
            </div>
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-3.5 w-16" />
              <Skeleton shape="field" className="w-full" />
            </div>
            <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} shape="block" className="h-14" />
              ))}
            </div>
          </Card>
          <Card size="sm">
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-5 w-32" />
              <Skeleton shape="line" className="h-3.5 w-48" />
            </div>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton shape="line" className="h-3.5 flex-1" />
                <Skeleton shape="pill" className="h-5 w-12" />
              </div>
            ))}
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
