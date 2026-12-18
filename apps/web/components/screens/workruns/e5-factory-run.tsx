"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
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
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ChatSteps, type ChatStep } from "./chat-column"

// E5 · Factory run (/factory/[id]): one ticket going through the software factory's five fixed stations (classifier,
// researcher, analyst, implementer, reviewer), each with its state and what it found; what the current station is
// doing; the draft pull request it opened; and a station's question to a person, answered here. States: running, a
// question waiting for the person (the run pauses), the run stopped after a station failed, the page could not load.
// Origin: ours. T12 (Software Factory) runs the same five stations from GitHub, Linear and HTTP intake with no web page;
// T24 has a web page, but about threads, not stations (that is E15). We show the stations as a row the run moves along.

export type StationKey =
  "classifier" | "researcher" | "analyst" | "implementer" | "reviewer"

export type Station = {
  key: StationKey
  state: "done" | "running" | "waiting" | "asking" | "failed"
  /** What it found or did, in a few words; empty until it starts. */
  result?: string
}

export type FactoryRun = {
  number: number
  title: string
  source: string
  started: string
  status: "running" | "paused" | "failed" | "done"
  stations: readonly Station[]
  /** The station at work (or the one that stopped) and its steps. */
  current: { station: StationKey; steps: readonly ChatStep[] }
  pullRequest?: {
    number: number
    title: string
    repo: string
    files: number
    added: number
    removed: number
  }
  clarification?: {
    station: StationKey
    question: string
    answer?: string
    answeredBy?: string
  }
  failure?: string
}

const stationIcon: Record<StationKey, IconName> = {
  classifier: "list-filter",
  researcher: "search",
  analyst: "text-search",
  implementer: "code",
  reviewer: "badge-check",
}

const stationBadge = {
  done: "success",
  running: "info",
  waiting: "secondary",
  asking: "warning",
  failed: "destructive",
} as const

const runBadge = {
  running: "info",
  paused: "warning",
  failed: "destructive",
  done: "success",
} as const

export function FactoryRunView({
  run,
  error,
  onRetry,
  onStop,
  onRestartStation,
  onAnswer,
  onOpenPullRequest,
  busy = false,
}: {
  run: FactoryRun
  error?: ScreenError
  onRetry?: () => void
  onStop?: () => void
  onRestartStation?: () => void
  onAnswer?: Answer
  onOpenPullRequest?: () => void
  /** Stopping the run, or restarting a station, is on its way. */
  busy?: boolean
}) {
  const t = useTranslations("Screens.E5")
  const name = (key: StationKey) => t(`station.${key}`).toLowerCase()
  const pending =
    run.clarification && !run.clarification.answer
      ? run.clarification
      : undefined
  return (
    <ScreenPage
      title={run.title}
      description={t("description", {
        number: run.number,
        source: run.source,
        when: run.started,
      })}
      badges={
        error ? undefined : (
          <Badge variant={runBadge[run.status]}>{t(`run.${run.status}`)}</Badge>
        )
      }
      actions={
        !error && (run.status === "running" || run.status === "paused") ? (
          <Button variant="outline" onClick={onStop} pending={busy}>
            <Icon name="square" />
            {t("stop")}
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
      ) : (
        <div className="grid gap-6">
          {run.status === "failed" && run.failure && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>{t("failedTitle")}</AlertTitle>
              <AlertDescription>{run.failure}</AlertDescription>
              <AlertAction>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRestartStation}
                  pending={busy}
                >
                  <Icon name="rotate-ccw" />
                  {t("restartStation", { station: name(run.current.station) })}
                </Button>
              </AlertAction>
            </Alert>
          )}
          <ol
            aria-label={t("stations")}
            className="m-0 grid list-none gap-3 p-0 md:grid-cols-5"
          >
            {run.stations.map((station, index) => (
              <Item
                key={station.key}
                render={<li />}
                variant={
                  station.key === run.current.station ? "muted" : "outline"
                }
                size="sm"
                className="flex-col items-start max-md:flex-row max-md:flex-nowrap max-md:items-center"
              >
                <ItemMedia variant="icon">
                  <Icon name={stationIcon[station.key]} />
                </ItemMedia>
                {/* Not ItemContent: its 12rem basis would become a height in this column. */}
                <div className="grid min-w-0 gap-1 max-md:flex-1">
                  <ItemDescription>
                    {t("stationNumber", { number: index + 1 })}
                  </ItemDescription>
                  <ItemTitle>{t(`station.${station.key}`)}</ItemTitle>
                  <ItemDescription>
                    {station.result ?? t("notStarted")}
                  </ItemDescription>
                </div>
                <div className="mt-auto max-md:mt-0">
                  <Badge variant={stationBadge[station.state]} size="sm">
                    {t(`state.${station.state}`)}
                  </Badge>
                </div>
              </Item>
            ))}
          </ol>
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="grid min-w-0 gap-6 md:col-start-2 md:row-start-1">
              {pending && (
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>
                      {t("questionFrom", { station: name(pending.station) })}
                    </CardTitle>
                    <CardDescription>{t("questionHint")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <AnswerForm
                      question={pending.question}
                      onAnswer={onAnswer}
                    />
                  </CardContent>
                </Card>
              )}
              <Card size="sm">
                <CardHeader>
                  <CardTitle>{t("pullRequest")}</CardTitle>
                  <CardDescription>
                    {run.pullRequest
                      ? `#${run.pullRequest.number} ${run.pullRequest.title}`
                      : t("noPullRequest")}
                  </CardDescription>
                  {run.pullRequest && (
                    <CardAction>
                      <Badge variant="warning">{t("draft")}</Badge>
                    </CardAction>
                  )}
                </CardHeader>
                {run.pullRequest && (
                  <>
                    <CardContent>
                      <p className="m-0 text-sm text-muted-foreground">
                        {t("prSummary", {
                          repo: run.pullRequest.repo,
                          files: run.pullRequest.files,
                          added: run.pullRequest.added,
                          removed: run.pullRequest.removed,
                        })}
                      </p>
                    </CardContent>
                    <CardFooter>
                      <Button
                        variant="outline"
                        className="max-md:w-full"
                        onClick={onOpenPullRequest}
                      >
                        <Icon name="external-link" />
                        {t("openOnGitHub")}
                      </Button>
                    </CardFooter>
                  </>
                )}
              </Card>
              {run.clarification?.answer && (
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>{t("clarification")}</CardTitle>
                    <CardDescription>
                      {t("answeredBy", {
                        station: name(run.clarification.station),
                        person: run.clarification.answeredBy ?? "",
                      })}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-3 text-sm">
                      <div className="grid gap-1">
                        <p className="m-0 text-muted-foreground">
                          {t("question")}
                        </p>
                        <p className="m-0">{run.clarification.question}</p>
                      </div>
                      <div className="grid gap-1">
                        <p className="m-0 text-muted-foreground">
                          {t("answer")}
                        </p>
                        <p className="m-0">{run.clarification.answer}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
            <Card size="sm" className="min-w-0 md:col-start-1 md:row-start-1">
              <CardHeader>
                <CardTitle>
                  {t("currentTitle", { station: name(run.current.station) })}
                </CardTitle>
                <CardDescription>{t("currentDescription")}</CardDescription>
              </CardHeader>
              <CardContent>
                <ChatSteps steps={run.current.steps} />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

/** An answer's result: ok, or the key of what to say (Screens.E5.errors). */
type Answer = (
  answer: string
) => Promise<{ ok: true } | { ok: false; error: string }>

const answered: Answer = async () => ({ ok: true })

function AnswerForm({
  question,
  onAnswer = answered,
}: {
  question: string
  onAnswer?: Answer
}) {
  const t = useTranslations("Screens.E5")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        const answer = String(
          new FormData(event.currentTarget).get("answer") ?? ""
        ).trim()
        if (!answer) return setFailure("answer")
        setFailure(null)
        startTransition(async () => {
          const result = await onAnswer(answer)
          if (!result.ok) setFailure(result.error)
        })
      }}
    >
      <Field invalid={failure !== null}>
        <FieldLabel htmlFor="factory-answer">{question}</FieldLabel>
        <Textarea
          id="factory-answer"
          name="answer"
          rows={3}
          maxLength={4000}
          placeholder={t("answerPlaceholder")}
          onChange={() => failure && setFailure(null)}
        />
        {failure ? (
          <FieldError>{t(`errors.${failure}`)}</FieldError>
        ) : (
          <FieldDescription>{t("answerNote")}</FieldDescription>
        )}
      </Field>
      <Button
        type="submit"
        pending={pending}
        className="justify-self-start max-md:justify-self-stretch"
      >
        <Icon name="send" />
        {t("sendAnswer")}
      </Button>
    </form>
  )
}

/** The shape of the loaded page: the head, five stations, what the current one does, the pull request. */
export function FactoryRunSkeleton() {
  return (
    <ScreenPageSkeleton badges>
      <div className="grid gap-6">
        <div className="grid gap-3 md:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} shape="box" className="h-48 max-md:h-24" />
          ))}
        </div>
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem]">
          <Card size="sm" className="md:col-start-2 md:row-start-1">
            <CardHeader>
              <Skeleton shape="line" className="h-3.5 w-28" />
              <Skeleton shape="line" className="h-3 w-52 max-w-full" />
            </CardHeader>
            <CardContent>
              <Skeleton shape="line" className="h-3.5 w-40" />
            </CardContent>
            <CardFooter>
              <Skeleton shape="field" className="w-36" />
            </CardFooter>
          </Card>
          <Card size="sm" className="md:col-start-1 md:row-start-1">
            <CardHeader>
              <Skeleton shape="line" className="h-3.5 w-44" />
              <Skeleton shape="line" className="h-3 w-64 max-w-full" />
            </CardHeader>
            <CardContent>
              <div className="grid gap-3">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} shape="line" className="h-3.5 w-3/5" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
