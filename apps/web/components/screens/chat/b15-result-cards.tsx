"use client"

import { useTranslations } from "next-intl"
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
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Meter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
  MeterValue,
} from "@eve-super-agent/ui/components/meter"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@eve-super-agent/ui/components/progress"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Stat,
  StatDelta,
  StatDescription,
  StatGroup,
  StatLabel,
  StatValue,
  type StatTone,
  type StatTrend,
} from "@eve-super-agent/ui/components/stat"
import { Trace } from "@eve-super-agent/ui/components/trace"

import { Link } from "@/i18n/navigation"

import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B15 · Result cards (US-13): what a tool returns, drawn as a card in the reply: a list of tasks, one task as it runs,
// a few figures, the reading of a text. Follows T16 (its task list, task, statistics and text analysis results).
// Ours: the same rows and badges as the Tasks page (E1), so a task reads alike in the chat and on its page; each
// card leads to where the thing lives; statistics say which way is good news; the analysis shows how sure Eve is.

export type ResultTask = {
  id: string
  title: string
  due: string
  status: "open" | "done" | "overdue"
}
export type ResultKind = "task-list" | "task" | "statistics" | "text-analysis"

export type ResultSet = {
  taskList: { request: string; reply: string; tasks: readonly ResultTask[] }
  task: {
    request: string
    reply: string
    title: string
    step: string
    progress: number
    details: readonly { label: string; value: string }[]
  }
  statistics: {
    request: string
    reply: string
    period: string
    figures: readonly {
      label: string
      value: string
      delta: string
      trend: StatTrend
      tone: StatTone
      note: string
    }[]
  }
  analysis: {
    request: string
    reply: string
    source: string
    sentiment: string
    intent: string
    confidence: number
    phrases: readonly string[]
    summary: string
  }
}

export function ResultCardsView({
  results,
  kind = "task-list",
  loading,
}: {
  results: ResultSet
  kind?: ResultKind
  /** The tool is still running: the card's shape with no values yet. */
  loading?: boolean
}) {
  const t = useTranslations("Screens.B15")
  const exchange =
    kind === "task-list"
      ? results.taskList
      : kind === "task"
        ? results.task
        : kind === "statistics"
          ? results.statistics
          : results.analysis
  return (
    <ConversationColumn composer={<ComposerShape busy={loading} />}>
      <UserMessage text={exchange.request} />
      <AssistantMessage
        text={loading ? undefined : [exchange.reply]}
        before={
          <Trace>
            <StepLine status={loading ? "running" : undefined}>
              {t(loading ? `running.${kind}` : `done.${kind}`)}
            </StepLine>
          </Trace>
        }
      >
        {loading ? (
          <ResultSkeleton />
        ) : kind === "task-list" ? (
          <TaskListCard tasks={results.taskList.tasks} />
        ) : kind === "task" ? (
          <TaskCard task={results.task} />
        ) : kind === "statistics" ? (
          <StatisticsCard statistics={results.statistics} />
        ) : (
          <AnalysisCard analysis={results.analysis} />
        )}
      </AssistantMessage>
    </ConversationColumn>
  )
}

const linkTo = (href: string | undefined) =>
  href ? { render: <Link href={href} /> } : {}

function Status({ status }: { status: ResultTask["status"] }) {
  const t = useTranslations("Screens.B15")
  const variant =
    status === "done"
      ? "success"
      : status === "overdue"
        ? "destructive"
        : "info"
  return <Badge variant={variant}>{t(`state.${status}`)}</Badge>
}

export function TaskListCard({
  tasks,
  title,
  openHref,
}: {
  tasks: readonly ResultTask[]
  /** The live card's own title; the board's comes from its words. */
  title?: string | undefined
  /** The live chat links to the Tasks page; the board draws the button alone. */
  openHref?: string | undefined
}) {
  const t = useTranslations("Screens.B15")
  const open = tasks.filter((task) => task.status !== "done").length
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{title ?? t("tasksTitle")}</CardTitle>
        <CardDescription>
          {t("tasksDescription", { open, count: tasks.length })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup bleed aria-label={title ?? t("tasksTitle")}>
          {tasks.map((task) => (
            <Item key={task.id} size="xs">
              <ItemContent>
                <ItemTitle>
                  <span className="min-w-0 truncate">{task.title}</span>
                </ItemTitle>
                <ItemDescription>
                  {t("due", { date: task.due })}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Status status={task.status} />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
      <CardFooter>
        <Button variant="ghost" size="sm" {...linkTo(openHref)}>
          {t("openTasks")}
          <Icon name="arrow-right" />
        </Button>
      </CardFooter>
    </Card>
  )
}

export function TaskCard({
  task,
  openHref,
  stoppable = true,
}: {
  task: ResultSet["task"]
  openHref?: string | undefined
  /** The board shows Stop; the live chat only when the task can be stopped from it. */
  stoppable?: boolean
}) {
  const t = useTranslations("Screens.B15")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{task.title}</CardTitle>
        <CardDescription>{t("taskDescription")}</CardDescription>
        <CardAction>
          <Badge variant="info">{t("runningBadge")}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          <Progress value={task.progress}>
            <ProgressLabel variant="muted">{task.step}</ProgressLabel>
            <ProgressValue />
          </Progress>
          <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
            {task.details.map((detail) => (
              <div key={detail.label} className="contents">
                <dt className="text-muted-foreground">{detail.label}</dt>
                <dd className="m-0">{detail.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </CardContent>
      <CardFooter>
        <div className="flex w-full flex-wrap justify-end gap-2">
          {stoppable && (
            <Button variant="ghost" size="sm">
              {t("stop")}
            </Button>
          )}
          <Button variant="outline" size="sm" {...linkTo(openHref)}>
            {t("openTask")}
            <Icon name="arrow-right" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}

export function StatisticsCard({
  statistics,
  title,
}: {
  statistics: ResultSet["statistics"]
  title?: string | undefined
}) {
  const t = useTranslations("Screens.B15")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{title ?? t("statsTitle")}</CardTitle>
        <CardDescription>{statistics.period}</CardDescription>
      </CardHeader>
      <CardContent>
        <StatGroup
          aria-label={title ?? t("statsTitle")}
          className="[--stat-min:9rem]"
        >
          {statistics.figures.map((figure) => (
            <Stat key={figure.label} size="compact">
              <StatLabel>{figure.label}</StatLabel>
              <StatDelta trend={figure.trend} tone={figure.tone}>
                {figure.delta}
              </StatDelta>
              <StatValue>{figure.value}</StatValue>
              <StatDescription>{figure.note}</StatDescription>
            </Stat>
          ))}
        </StatGroup>
      </CardContent>
    </Card>
  )
}

export function AnalysisCard({
  analysis,
  title,
}: {
  analysis: ResultSet["analysis"]
  title?: string | undefined
}) {
  const t = useTranslations("Screens.B15")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{title ?? t("analysisTitle")}</CardTitle>
        <CardDescription>{analysis.source}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t("sentiment")}</dt>
            <dd className="m-0">
              <Badge variant="success">{analysis.sentiment}</Badge>
            </dd>
            <dt className="text-muted-foreground">{t("intent")}</dt>
            <dd className="m-0">
              <Badge variant="warning">{analysis.intent}</Badge>
            </dd>
            <dt className="text-muted-foreground">{t("phrases")}</dt>
            <dd className="m-0 flex flex-wrap gap-1.5">
              {analysis.phrases.map((phrase) => (
                <Badge key={phrase} variant="outline">
                  {phrase}
                </Badge>
              ))}
            </dd>
          </dl>
          <Meter
            value={analysis.confidence}
            max={1}
            format={{ style: "percent" }}
          >
            <MeterLabel>{t("confidence")}</MeterLabel>
            <MeterValue />
            <MeterTrack>
              <MeterIndicator />
            </MeterTrack>
          </Meter>
          <p className="m-0 text-sm text-muted-foreground">
            {analysis.summary}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

export function ResultSkeleton() {
  return (
    <Card size="sm" aria-busy="true">
      <CardHeader>
        <Skeleton shape="line" className="h-4 w-40" />
        <Skeleton shape="line" className="h-3 w-56" />
      </CardHeader>
      <CardContent>
        <div className="grid gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="grid flex-1 gap-1.5">
                <Skeleton shape="line" className="h-3.5 w-3/4" />
                <Skeleton shape="line" className="h-3 w-24" />
              </div>
              <Skeleton shape="pill" className="h-5 w-14" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
