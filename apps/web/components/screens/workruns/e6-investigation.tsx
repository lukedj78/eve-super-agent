"use client"

import { useTranslations } from "next-intl"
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
  CardFooter,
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
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@eve-super-agent/ui/components/progress"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { Link } from "@/i18n/navigation"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ChatSteps, type ChatStep } from "./chat-column"

// E6 · Investigation (/investigate/[id]): Eve's answer to "why did this happen?", conclusion first: what happened, how
// sure it is and the next step, with the evidence that holds it up as the conclusion's footer, then the steps it took.
// States: done, still investigating (no conclusion yet, sources being checked), a source did not answer (the
// conclusion rests on the others), the page could not load.
// Origin: ours. T14 (Incident Response) posts the investigation in a Slack thread with an evidence footer; we keep its
// order (conclusion, then evidence) on a page and say which source did not answer instead of leaving it out.

export type Evidence = {
  source: string
  kind: "logs" | "status" | "dashboard" | "analytics" | "deploys"
  finding: string
  when: string
  state: "supports" | "rules-out" | "no-answer"
}

export type Investigation = {
  question: string
  askedBy: string
  place: string
  asked: string
  status: "running" | "done"
  conclusion?: {
    text: string
    confidence: "high" | "medium" | "low"
    next: string
  }
  evidence: readonly Evidence[]
  steps: readonly ChatStep[]
  /** While it runs: sources checked out of the planned ones. */
  checked?: { done: number; total: number }
  /** The coding tasks started from it (C-4), the newest first. */
  fixes?: readonly InvestigationFix[]
}

export type InvestigationFix = {
  id: string
  title: string
  repo: string
  status: "running" | "done" | "failed"
  pullRequest?: { number: number; state: "draft" | "open" }
}

const fixBadge = {
  running: "info",
  done: "success",
  failed: "destructive",
} as const

const kindIcon: Record<Evidence["kind"], IconName> = {
  logs: "terminal",
  status: "globe",
  dashboard: "chart-line",
  analytics: "chart-pie",
  deploys: "rotate-cw",
}

const evidenceBadge = {
  supports: "success",
  "rules-out": "secondary",
  "no-answer": "warning",
} as const
const confidenceBadge = {
  high: "success",
  medium: "warning",
  low: "destructive",
} as const

export function InvestigationView({
  investigation,
  error,
  onRetry,
  onShare,
  shared,
}: {
  investigation: Investigation
  error?: ScreenError
  onRetry?: () => void
  onShare?: () => void
  /** The link was just copied: the button says so for a moment. */
  shared?: boolean
}) {
  const t = useTranslations("Screens.E6")
  const runs = useTranslations("Screens.E4")
  const { conclusion, evidence } = investigation
  const fixes = investigation.fixes ?? []
  const silent = evidence.filter((item) => item.state === "no-answer")
  const answered = evidence.length - silent.length
  return (
    <ScreenPage
      title={investigation.question}
      description={t("description", {
        person: investigation.askedBy,
        place: investigation.place,
        when: investigation.asked,
      })}
      badges={
        error ? undefined : (
          <Badge variant={investigation.status === "done" ? "success" : "info"}>
            {t(`status.${investigation.status}`)}
          </Badge>
        )
      }
      actions={
        error || !conclusion ? undefined : (
          <Button variant="outline" onClick={onShare}>
            <Icon name={shared ? "check" : "share"} />
            {shared ? t("copied") : t("share")}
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
        <div className="grid gap-6">
          {conclusion && silent.length > 0 && (
            <Alert variant="warning">
              <Icon name="triangle-alert" />
              <AlertTitle>
                {t("partialTitle", { count: silent.length })}
              </AlertTitle>
              <AlertDescription>
                {t("partialDescription", {
                  sources: silent.map((item) => item.source).join(", "),
                  count: answered,
                })}
              </AlertDescription>
            </Alert>
          )}
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="grid min-w-0 gap-6">
              <Card
                size="sm"
                emphasis={Boolean(conclusion)}
                className="min-w-0"
              >
                <CardHeader>
                  <CardTitle>{t("conclusion")}</CardTitle>
                  {conclusion ? (
                    <CardAction>
                      <Badge variant={confidenceBadge[conclusion.confidence]}>
                        {t(`confidence.${conclusion.confidence}`)}
                      </Badge>
                    </CardAction>
                  ) : (
                    <CardDescription>{t("runningDescription")}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  {conclusion ? (
                    <div className="grid gap-4">
                      <p className="m-0 text-subheading text-balance">
                        {conclusion.text}
                      </p>
                      <p className="m-0 flex items-start gap-2 text-sm">
                        <span className="mt-0.5 flex text-muted-foreground">
                          <Icon name="arrow-right" size={16} />
                        </span>
                        <span>
                          <span className="font-label">{t("next")} </span>
                          {conclusion.next}
                        </span>
                      </p>
                    </div>
                  ) : (
                    investigation.checked && (
                      // The info tint: progress is a state, and the yellow is kept for the main action.
                      <div className="tint-info">
                        <Progress
                          value={investigation.checked.done}
                          max={investigation.checked.total}
                        >
                          <ProgressLabel variant="muted">
                            {t("checking")}
                          </ProgressLabel>
                          <ProgressValue>
                            {() =>
                              t("checked", {
                                done: investigation.checked?.done ?? 0,
                                total: investigation.checked?.total ?? 0,
                              })
                            }
                          </ProgressValue>
                        </Progress>
                      </div>
                    )
                  )}
                </CardContent>
                <CardFooter>
                  <div className="grid w-full gap-2">
                    <h2 className="m-0 text-caption text-muted-foreground">
                      {t("evidence", { count: evidence.length })}
                    </h2>
                    <ItemGroup
                      bleed
                      aria-label={t("evidence", { count: evidence.length })}
                    >
                      {evidence.map((item) => (
                        <Item
                          key={item.source}
                          size="xs"
                          className="items-start"
                        >
                          <ItemMedia variant="icon">
                            <Icon name={kindIcon[item.kind]} />
                          </ItemMedia>
                          <ItemContent>
                            <ItemTitle>{item.source}</ItemTitle>
                            <ItemDescription>
                              {item.finding} · {item.when}
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <Badge
                              variant={evidenceBadge[item.state]}
                              size="sm"
                            >
                              {t(`evidenceState.${item.state}`)}
                            </Badge>
                          </ItemActions>
                        </Item>
                      ))}
                    </ItemGroup>
                  </div>
                </CardFooter>
              </Card>
              {fixes.length > 0 && (
                <Card size="sm" className="min-w-0">
                  <CardHeader>
                    <CardTitle>{t("fixesTitle")}</CardTitle>
                    <CardDescription>
                      {t("fixesDescription", { count: fixes.length })}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ItemGroup bleed aria-label={t("fixesTitle")}>
                      {fixes.map((fix) => (
                        <Item key={fix.id} size="xs" nowrap>
                          <ItemMedia variant="icon">
                            <Icon name="code-xml" />
                          </ItemMedia>
                          <ItemContent>
                            <ItemTitle>{fix.title}</ItemTitle>
                            <ItemDescription>
                              {fix.pullRequest
                                ? t("fixPullRequest", {
                                    repo: fix.repo,
                                    number: fix.pullRequest.number,
                                    state: runs(
                                      `prState.${fix.pullRequest.state}`
                                    ),
                                  })
                                : fix.repo}
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <Badge variant={fixBadge[fix.status]} size="sm">
                              {runs(`state.${fix.status}`)}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={t("openFix", { title: fix.title })}
                              render={<Link href={`/code/${fix.id}`} />}
                            >
                              {t("open")}
                            </Button>
                          </ItemActions>
                        </Item>
                      ))}
                    </ItemGroup>
                  </CardContent>
                </Card>
              )}
            </div>
            <Card size="sm" className="min-w-0">
              <CardHeader>
                <CardTitle>{t("howTitle")}</CardTitle>
                <CardDescription>
                  {t("howDescription", { count: investigation.steps.length })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChatSteps steps={investigation.steps} />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the head, the conclusion with its evidence footer, the steps beside it. */
export function InvestigationSkeleton() {
  return (
    <ScreenPageSkeleton badges>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem]">
        <Card size="sm">
          <CardHeader>
            <Skeleton shape="line" className="h-3.5 w-24" />
          </CardHeader>
          <CardContent>
            <div className="grid gap-2.5">
              <Skeleton shape="line" className="h-5 w-full" />
              <Skeleton shape="line" className="h-5 w-4/5" />
              <Skeleton shape="line" className="mt-2 h-3.5 w-3/5" />
            </div>
          </CardContent>
          <CardFooter>
            <div className="grid w-full gap-4">
              <Skeleton shape="line" className="h-3 w-24" />
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton shape="box" className="size-8" />
                  <div className="grid flex-1 gap-1.5">
                    <Skeleton shape="line" className="h-3.5 w-40" />
                    <Skeleton shape="line" className="h-3 w-4/5" />
                  </div>
                  <Skeleton shape="pill" className="h-5 w-16" />
                </div>
              ))}
            </div>
          </CardFooter>
        </Card>
        <Card size="sm">
          <CardHeader>
            <Skeleton shape="line" className="h-3.5 w-32" />
            <Skeleton shape="line" className="h-3 w-44" />
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} shape="line" className="h-3.5 w-4/5" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
