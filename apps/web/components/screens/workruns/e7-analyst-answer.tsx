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
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@eve-super-agent/ui/components/progress"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import { ApprovalCard } from "@/components/blocks/approval-card-01/approval-card"

import type { ScreenError } from "../parts"
import {
  ChatColumn,
  EveMessage,
  PersonMessage,
  type ChatStep,
} from "./chat-column"

// E7 · Analyst answer (a component in the chat): Eve answers a question about the company's data with a chart, the
// table behind it, and the SQL it ran, folded. A query that costs more than the workspace's limit waits for the person
// who asked, in an approval card with the estimated cost, before it runs. States: answered, approval waiting, the answer
// being prepared, the query failed.
// Origin: ours. T15 (Data Analyst) posts the cost approval and the charts as Slack cards; T26 answers in Slack with no
// charts and no cost approval. The approval reuses the app's approval card (blocks/approval-card-01).
// Gap: the kit has no chart primitive. The bars are vertical Progress bars on the neutral tint (chart-1's colour), with
// the figures as their values and the table under them for the exact numbers.

export type AnalystBar = { label: string; value: number; display: string }

export type AnalystAnswer = {
  question: string
  askedBy: string
  steps: readonly ChatStep[]
  summary: string
  chart: { title: string; description: string; bars: readonly AnalystBar[] }
  table: { head: readonly string[]; rows: readonly (readonly string[])[] }
  sql: string
  cost: { estimate: string; rows: string; time: string; charged?: string }
}

export type AnalystAnswerState = "answered" | "approval" | "loading" | "failed"

export function AnalystAnswerView({
  answer,
  state = "answered",
  error,
  onApprove,
  onCancel,
  onRetry,
}: {
  answer: AnalystAnswer
  state?: AnalystAnswerState
  error?: ScreenError
  onApprove?: () => void
  onCancel?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E7")
  const card = (
    <AnalystCard
      answer={answer}
      state={state}
      error={error}
      onApprove={onApprove}
      onCancel={onCancel}
      onRetry={onRetry}
    />
  )
  return (
    <ChatColumn busy={state === "loading"}>
      <PersonMessage>{answer.question}</PersonMessage>
      {state === "approval" ? (
        <EveMessage steps={answer.steps.slice(0, 2)} text={t("approvalText")}>
          {card}
        </EveMessage>
      ) : state === "loading" ? (
        <EveMessage
          steps={[
            ...answer.steps.slice(0, 2),
            {
              title: t("running"),
              detail: answer.cost.rows,
              status: "running",
            },
          ]}
        >
          {card}
        </EveMessage>
      ) : state === "failed" ? (
        <EveMessage
          steps={[
            ...answer.steps.slice(0, 2),
            { title: t("running"), status: "error" },
          ]}
        >
          {card}
        </EveMessage>
      ) : (
        <EveMessage steps={answer.steps} text={answer.summary}>
          {card}
        </EveMessage>
      )}
    </ChatColumn>
  )
}

/** What the card needs: who asked, the chart, the table behind it, the SQL and its cost. */
export type AnalystResult = Pick<
  AnalystAnswer,
  "askedBy" | "chart" | "table" | "sql" | "cost"
>

/**
 * The answer's card, under Eve's steps and words: the cost approval, the answer being prepared, the query that failed,
 * or the chart with its table and SQL. The chat draws it from the query tool's call (P-8).
 */
export function AnalystCard({
  answer,
  state = "answered",
  description,
  error,
  onApprove,
  onCancel,
  onRetry,
}: {
  answer: AnalystResult
  state?: AnalystAnswerState
  /** What the query reads, in a sentence; the board's own words without one. */
  description?: string
  error?: ScreenError
  onApprove?: () => void
  onCancel?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E7")
  if (state === "approval")
    return (
      <ApprovalCard
        title={t("approvalTitle")}
        description={description ?? t("approvalDescription")}
        status={{ label: t("waiting"), tone: "warning" }}
        figures={[
          { label: t("estimate"), value: answer.cost.estimate },
          { label: t("rowsToScan"), value: answer.cost.rows },
          { label: t("time"), value: answer.cost.time },
        ]}
        primary={{
          label: t("run"),
          confirm: t("approvalTitle"),
          icon: "play",
          onClick: () => onApprove?.(),
          irreversible: t("onlyAsker", { person: answer.askedBy }),
        }}
        secondary={[{ label: t("cancel"), onClick: () => onCancel?.() }]}
      >
        <Sql sql={answer.sql} />
      </ApprovalCard>
    )
  if (state === "loading") return <AnswerSkeleton />
  if (state === "failed")
    return (
      <Alert variant="destructive" live>
        <Icon name="circle-alert" />
        <AlertTitle>{t("failedTitle")}</AlertTitle>
        <AlertDescription>
          {error?.message ?? t("failedDescription")}
        </AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <Icon name="refresh-cw" />
            {t("tryAgain")}
          </Button>
        </AlertAction>
      </Alert>
    )
  return (
    <>
      <BarChart chart={answer.chart} />
      <Table aria-label={answer.chart.title}>
        <TableHeader>
          <TableRow>
            {answer.table.head.map((cell, index) => (
              <TableHead
                key={cell}
                numeric={index > 0}
                className={index > 2 ? "max-md:hidden" : undefined}
              >
                {cell}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {answer.table.rows.map((row) => (
            <TableRow key={row[0]}>
              {row.map((cell, index) => (
                <TableCell
                  key={index}
                  numeric={index > 0}
                  ink={index === 0}
                  className={index > 2 ? "max-md:hidden" : undefined}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Sql sql={answer.sql} />
      {answer.cost.charged && (
        <p className="m-0 flex items-center gap-2 text-caption text-muted-foreground">
          <Icon name="shield-check" size={14} />
          {t("charged", {
            cost: answer.cost.charged,
            rows: answer.cost.rows,
          })}
        </p>
      )}
    </>
  )
}

/** The chart: one vertical bar per period on the neutral tint, its figure on top and its name under it. */
function BarChart({ chart }: { chart: AnalystAnswer["chart"] }) {
  const top = Math.max(...chart.bars.map((bar) => bar.value)) * 1.08
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{chart.title}</CardTitle>
        <CardDescription>{chart.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-1 overflow-x-auto tint-neutral">
          {chart.bars.map((bar) => (
            <Progress
              key={bar.label}
              orientation="vertical"
              shape="rounded"
              value={bar.value}
              max={top}
              aria-label={`${bar.label}: ${bar.display}`}
              className="flex-1 [--progress-length:140px] [--progress-thickness:28px]"
            >
              <ProgressValue>{() => bar.display}</ProgressValue>
              <ProgressLabel variant="caption">{bar.label}</ProgressLabel>
            </Progress>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function Sql({ sql }: { sql: string }) {
  const t = useTranslations("Screens.E7")
  return (
    <Collapsible gap="sm">
      <CollapsibleTrigger variant="ghost">
        <Icon name="database" />
        {t("showSql")}
        <Badge variant="secondary" size="sm">
          {t("readOnly")}
        </Badge>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <CodeBlock size="sm">
          <CodeBlockContent>{sql}</CodeBlockContent>
        </CodeBlock>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** The answer while the query runs: the chart's card, the table's rows, the folded SQL. */
function AnswerSkeleton() {
  return (
    <div className="grid gap-3" aria-hidden="true">
      <Skeleton shape="line" className="h-3.5 w-4/5" />
      <Card size="sm">
        <CardHeader>
          <Skeleton shape="line" className="h-3.5 w-40" />
          <Skeleton shape="line" className="h-3 w-28" />
        </CardHeader>
        <CardContent>
          <div className="flex h-44 items-end justify-around gap-4">
            <Skeleton className="h-20 w-7" />
            <Skeleton className="h-24 w-7" />
            <Skeleton className="h-22 w-7" />
            <Skeleton className="h-28 w-7" />
            <Skeleton className="h-32 w-7" />
            <Skeleton className="h-40 w-7" />
            <Skeleton className="h-36 w-7" />
          </div>
        </CardContent>
      </Card>
      <Skeleton className="h-36 w-full" />
      <Skeleton shape="line" className="h-3.5 w-32" />
    </div>
  )
}

/** The answer while the chat loads: the person's question and the shape of Eve's reply. */
export function AnalystAnswerSkeleton() {
  return (
    <ChatColumn busy>
      <div className="flex justify-end">
        <Skeleton shape="bubble-end" className="h-9 w-72" />
      </div>
      <AnswerSkeleton />
    </ChatColumn>
  )
}
