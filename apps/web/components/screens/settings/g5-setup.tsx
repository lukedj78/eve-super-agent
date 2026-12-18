"use client"

import { Fragment } from "react"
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
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@eve-super-agent/ui/components/progress"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SkeletonCardHead, SkeletonRows } from "./skeleton-rows"

// G5 · Setup (/admin/setup, admins): getting Eve running as steps that check themselves, ending in a first task.
// Follows T24's launcher (four checked steps: Vercel, GitHub, Slack, first task; lib/setup.ts) and T21's deployment
// page (one tile per service with its status and help). Ours: one ordered list instead of tiles, a step that fails
// says what to change and where under its row, the checks run again by themselves, and the last step is the first
// task itself, typed right there, which is the page's one main action once every check has passed.

export type SetupStepId =
  "protect" | "hosting" | "github" | "slack" | "first-task"

export type SetupStep = {
  id: SetupStepId
  status: "passed" | "checking" | "failed" | "waiting"
  /** What the check found (a project, an app, a workspace), put into the step's sentence. */
  target?: string
  /** True when the fix is a change where Eve runs, said under the row: no button leads anywhere. */
  fixedElsewhere?: boolean
}

export type SetupFacts = {
  workspace: string
  region: string
  admins: string
  lastCheck: string
}

const MEDIA: Record<
  SetupStep["status"],
  { icon: IconName; tone?: "success" | "danger" | "info" }
> = {
  passed: { icon: "check", tone: "success" },
  checking: { icon: "loader-circle", tone: "info" },
  failed: { icon: "circle-alert", tone: "danger" },
  waiting: { icon: "circle-dashed" },
}

const BADGE = {
  passed: "success",
  checking: "info",
  failed: "destructive",
  waiting: "secondary",
} as const

export function SetupView({
  steps,
  facts,
  suggestion,
  error,
  onCheckAgain,
  onFix,
  onHelp,
  onRunFirstTask,
  onRetry,
}: {
  steps: readonly SetupStep[]
  facts: SetupFacts
  /** A first task to start from, written for this workspace. */
  suggestion: string
  error?: ScreenError
  onCheckAgain?: () => void
  onFix?: (id: SetupStepId) => void
  onHelp?: (id: SetupStepId) => void
  onRunFirstTask?: (task: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.G5")
  const checks = steps.filter((step) => step.id !== "first-task")
  const passed = checks.filter((step) => step.status === "passed").length
  const ready = passed === checks.length
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button variant="outline" onClick={onCheckAgain}>
          <Icon name="refresh-cw" />
          {t("checkAgain")}
        </Button>
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("stepsTitle")}</CardTitle>
              <CardDescription>
                {ready ? t("stepsReady") : t("stepsDescription")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="tone-success">
                  <Progress value={passed} max={checks.length}>
                    <ProgressLabel>
                      {t("progress", { passed, total: checks.length })}
                    </ProgressLabel>
                    <ProgressValue />
                  </Progress>
                </div>
                <ItemGroup bleed>
                  {steps.map((step, index) => (
                    <Fragment key={step.id}>
                      {index > 0 && <ItemSeparator />}
                      <Step
                        step={step}
                        number={index + 1}
                        ready={ready}
                        suggestion={suggestion}
                        onFix={onFix}
                        onHelp={onHelp}
                        onRunFirstTask={onRunFirstTask}
                      />
                    </Fragment>
                  ))}
                </ItemGroup>
              </div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("factsTitle")}</CardTitle>
              <CardDescription>
                {t("factsDescription", { time: facts.lastCheck })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl>
                <dt>{t("workspace")}</dt>
                <dd>{facts.workspace}</dd>
                <dt>{t("region")}</dt>
                <dd>{facts.region}</dd>
                <dt>{t("admins")}</dt>
                <dd>{facts.admins}</dd>
              </dl>
            </CardContent>
          </Card>
        </div>
      )}
    </ScreenPage>
  )
}

function Step({
  step,
  number,
  ready,
  suggestion,
  onFix,
  onHelp,
  onRunFirstTask,
}: {
  step: SetupStep
  number: number
  ready: boolean
  suggestion: string
  onFix?: (id: SetupStepId) => void
  onHelp?: (id: SetupStepId) => void
  onRunFirstTask?: (task: string) => void
}) {
  const t = useTranslations("Screens.G5")
  const last = step.id === "first-task"
  const media =
    last && ready
      ? { icon: "sparkles" as IconName, tone: undefined }
      : MEDIA[step.status]
  const said = last
    ? ready
      ? t("steps.first-task.ready")
      : t("steps.first-task.waiting")
    : t(`steps.${step.id}.${step.status}`, { target: step.target ?? "" })
  return (
    <Item size="sm">
      <ItemMedia variant="icon" tone={media.tone}>
        <Icon name={media.icon} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          {t("stepTitle", { number, title: t(`steps.${step.id}.title`) })}
          {!(last && ready) && (
            <Badge variant={BADGE[step.status]}>
              {t(`state.${step.status}`)}
            </Badge>
          )}
        </ItemTitle>
        <ItemDescription>{said}</ItemDescription>
      </ItemContent>
      {!last && step.status !== "passed" && !step.fixedElsewhere && (
        <ItemActions>
          {step.status === "failed" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onFix?.(step.id)}
            >
              <Icon name="external-link" />
              {t(`steps.${step.id}.fix`)}
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => onHelp?.(step.id)}>
              {t("help")}
            </Button>
          )}
        </ItemActions>
      )}
      {step.status === "failed" && (
        <ItemFooter>
          <Alert inset variant="destructive" className="w-full">
            <Icon name="circle-alert" />
            <AlertTitle>{t(`steps.${step.id}.failedTitle`)}</AlertTitle>
            <AlertDescription>
              {t(`steps.${step.id}.failedHow`)}
            </AlertDescription>
          </Alert>
        </ItemFooter>
      )}
      {last && ready && (
        <ItemFooter>
          <form
            className="flex w-full gap-2 max-md:flex-col"
            onSubmit={(event) => {
              event.preventDefault()
              const task = new FormData(event.currentTarget).get("task")
              if (typeof task === "string" && task.trim())
                onRunFirstTask?.(task.trim())
            }}
          >
            <Input
              name="task"
              aria-label={t("firstTaskLabel")}
              defaultValue={suggestion}
              className="min-w-0 flex-1"
            />
            <Button type="submit">
              <Icon name="send" />
              {t("runFirstTask")}
            </Button>
          </form>
        </ItemFooter>
      )}
    </Item>
  )
}

/** The shape of the loaded page: the steps' card (progress, five rows) and the facts beside it. */
export function SetupSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <Card size="sm">
          <SkeletonCardHead />
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-3.5 w-40" />
            <Skeleton shape="pill" className="h-1.5 w-full" />
          </div>
          <SkeletonRows rows={5} />
        </Card>
        <Card size="sm">
          <SkeletonCardHead />
          <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Fragment key={i}>
                <Skeleton shape="line" className="h-3.5 w-20" />
                <Skeleton shape="line" className="h-3.5 w-32" />
              </Fragment>
            ))}
          </div>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
