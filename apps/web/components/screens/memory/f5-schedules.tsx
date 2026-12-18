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
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Switch } from "@eve-super-agent/ui/components/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { RowsCardSkeleton } from "./memory-parts"

// F5 · Scheduled tasks (/schedules): what Eve does on its own at set times, with a switch to pause each one, the
// output of a run, and a run that stopped to ask something. Ours: no template has the page. T9 creates schedules in
// the chat, T13 fixes them in code, T21 runs them behind its watches; T28 has the run that waits for an answer, which
// we draw here with its question. The create form asks what, how often, where the result goes, and whether Eve must
// ask before acting.

export type RunStatus = "done" | "failed" | "waiting"

export type Schedule = {
  id: string
  name: string
  /** How often, as it reads ("Every Monday at 08:00"). */
  cadence: string
  next: string
  last?: { status: RunStatus; when: string }
  active: boolean
}

export type ScheduleRun = {
  scheduleId: string
  name: string
  when: string
  duration: string
  status: RunStatus
  /** Where the result went ("#team", "your email"). */
  sentTo?: string
  output: readonly string[]
  /** The run stopped to ask this: the choices Eve offers, and the person may write their own. */
  question?: { text: string; options: readonly string[] }
}

export type ScheduleDraft = {
  task: string
  repeat: "daily" | "weekdays" | "weekly" | "monthly"
  day: string
  time: string
  deliver: "chat" | "email" | "channel"
  askFirst: boolean
}

export function SchedulesView({
  schedules,
  run,
  draft,
  error,
  onNew,
  onToggle,
  onOpen,
  onRunNow,
  onDelete,
  onAnswer,
  onDraftChange,
  onCreate,
  onCancelCreate,
  onRetry,
}: {
  schedules: readonly Schedule[]
  /** The run shown under the list: the last one of the chosen schedule. */
  run?: ScheduleRun
  /** The create form, open in a dialog. */
  draft?: ScheduleDraft
  error?: ScreenError
  onNew?: () => void
  onToggle?: (id: string, active: boolean) => void
  onOpen?: (id: string) => void
  onRunNow?: (id: string) => void
  onDelete?: (id: string) => void
  onAnswer?: (answer: string) => void
  onDraftChange?: (draft: ScheduleDraft) => void
  onCreate?: () => void
  onCancelCreate?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F5")
  const empty = schedules.length === 0 && !error
  // One yellow a view: the answer Eve waits for, or the form, takes it from New schedule.
  const waiting = run?.status === "waiting" && run.question
  const add = (
    <Button variant={waiting || draft ? "outline" : "default"} onClick={onNew}>
      <Icon name="plus" />
      {t("new")}
    </Button>
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={empty ? undefined : add}
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="calendar"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid gap-6">
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("task")}</TableHead>
                  <TableHead>{t("repeats")}</TableHead>
                  <TableHead>{t("next")}</TableHead>
                  <TableHead>{t("last")}</TableHead>
                  <TableHead>{t("active")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((schedule) => (
                  <TableRow key={schedule.id}>
                    <TableCell ink>{schedule.name}</TableCell>
                    <TableCell>{schedule.cadence}</TableCell>
                    <TableCell>
                      {schedule.active ? schedule.next : t("paused")}
                    </TableCell>
                    <TableCell>
                      <LastRun last={schedule.last} />
                    </TableCell>
                    <TableCell>
                      <Switch
                        aria-label={t("activeLabel", { name: schedule.name })}
                        checked={schedule.active}
                        onCheckedChange={(checked) =>
                          onToggle?.(schedule.id, checked)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <RowMenu
                        schedule={schedule}
                        onOpen={onOpen}
                        onRunNow={onRunNow}
                        onDelete={onDelete}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {schedules.map((schedule, index) => (
                <Fragment key={schedule.id}>
                  {index > 0 && <ItemSeparator />}
                  <Item size="row" nowrap>
                    <ItemContent>
                      <ItemTitle>{schedule.name}</ItemTitle>
                      <ItemDescription>
                        {schedule.cadence} ·{" "}
                        {schedule.active ? schedule.next : t("paused")}
                      </ItemDescription>
                      {schedule.last && (
                        <span className="pt-1">
                          <LastRun last={schedule.last} />
                        </span>
                      )}
                    </ItemContent>
                    <ItemActions>
                      <Switch
                        aria-label={t("activeLabel", { name: schedule.name })}
                        checked={schedule.active}
                        onCheckedChange={(checked) =>
                          onToggle?.(schedule.id, checked)
                        }
                      />
                    </ItemActions>
                  </Item>
                </Fragment>
              ))}
            </ItemGroup>
          </Card>
          {run && <RunCard run={run} onAnswer={onAnswer} />}
        </div>
      )}
      {draft && (
        <CreateDialog
          draft={draft}
          onChange={onDraftChange}
          onCreate={onCreate}
          onCancel={onCancelCreate}
        />
      )}
    </ScreenPage>
  )
}

function LastRun({ last }: { last?: Schedule["last"] }) {
  const t = useTranslations("Screens.F5")
  if (!last)
    return <span className="text-sm text-muted-foreground">{t("never")}</span>
  const variant =
    last.status === "done"
      ? "success"
      : last.status === "failed"
        ? "destructive"
        : "warning"
  return (
    <Badge variant={variant}>
      {t(`run.${last.status}`)} · {last.when}
    </Badge>
  )
}

function RowMenu({
  schedule,
  onOpen,
  onRunNow,
  onDelete,
}: {
  schedule: Schedule
  onOpen?: (id: string) => void
  onRunNow?: (id: string) => void
  onDelete?: (id: string) => void
}) {
  const t = useTranslations("Screens.F5")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("menu", { name: schedule.name })}
          />
        }
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => onOpen?.(schedule.id)}>
          <Icon name="pencil" />
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onRunNow?.(schedule.id)}>
          <Icon name="play" />
          {t("runNow")}
        </DropdownMenuItem>
        <DropdownMenuItem destructive onClick={() => onDelete?.(schedule.id)}>
          <Icon name="trash" />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function RunCard({
  run,
  onAnswer,
}: {
  run: ScheduleRun
  onAnswer?: (answer: string) => void
}) {
  const t = useTranslations("Screens.F5")
  const variant =
    run.status === "done"
      ? "success"
      : run.status === "failed"
        ? "destructive"
        : "warning"
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("runTitle", { name: run.name })}</CardTitle>
        <CardDescription>
          {run.when} · {run.duration}
          {run.sentTo ? ` · ${t("sentTo", { to: run.sentTo })}` : ""}
        </CardDescription>
        <CardAction>
          <Badge variant={variant}>{t(`run.${run.status}`)}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid max-w-prose gap-2 text-sm">
          {run.output.map((line) => (
            <p key={line} className="m-0">
              {line}
            </p>
          ))}
        </div>
      </CardContent>
      {run.status === "waiting" && run.question && (
        <CardFooter>
          <form
            className="grid w-full gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              const answer = new FormData(event.currentTarget).get("answer")
              if (typeof answer === "string" && answer.trim())
                onAnswer?.(answer.trim())
            }}
          >
            <Alert variant="warning" inset>
              <Icon name="circle-help" />
              <AlertTitle>{t("waitingTitle")}</AlertTitle>
              <AlertDescription>{run.question.text}</AlertDescription>
            </Alert>
            <div className="flex flex-wrap gap-2">
              {run.question.options.map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onAnswer?.(option)}
                >
                  {option}
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                name="answer"
                aria-label={t("answerLabel")}
                placeholder={t("answerPlaceholder")}
                className="min-w-0 flex-1"
              />
              <Button type="submit">
                <Icon name="send" />
                {t("send")}
              </Button>
            </div>
          </form>
        </CardFooter>
      )}
    </Card>
  )
}

const REPEATS = ["daily", "weekdays", "weekly", "monthly"] as const
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const
const DELIVERIES = ["chat", "email", "channel"] as const

function CreateDialog({
  draft,
  onChange,
  onCreate,
  onCancel,
}: {
  draft: ScheduleDraft
  onChange?: (draft: ScheduleDraft) => void
  onCreate?: () => void
  onCancel?: () => void
}) {
  const t = useTranslations("Screens.F5")
  const repeats = REPEATS.map((value) => ({
    value,
    label: t(`repeat.${value}`),
  }))
  const days = DAYS.map((value) => ({ value, label: t(`day.${value}`) }))
  const deliveries = DELIVERIES.map((value) => ({
    value,
    label: t(`deliver.${value}`),
  }))
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel?.()}>
      <DialogContent closeLabel={t("close")}>
        <DialogHeader>
          <DialogTitle>{t("createTitle")}</DialogTitle>
          <DialogDescription>{t("createDescription")}</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel>{t("taskLabel")}</FieldLabel>
            <Textarea
              rows={3}
              value={draft.task}
              placeholder={t("taskPlaceholder")}
              onValueChange={(task) => onChange?.({ ...draft, task })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel>{t("repeatLabel")}</FieldLabel>
              <Select
                items={repeats}
                value={draft.repeat}
                onValueChange={(next) =>
                  next &&
                  onChange?.({
                    ...draft,
                    repeat: next as ScheduleDraft["repeat"],
                  })
                }
              >
                <SelectTrigger
                  aria-label={t("repeatLabel")}
                  className="w-full min-w-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {repeats.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>{t("dayLabel")}</FieldLabel>
              <Select
                items={days}
                value={draft.day}
                disabled={draft.repeat !== "weekly"}
                onValueChange={(next) =>
                  next && onChange?.({ ...draft, day: String(next) })
                }
              >
                <SelectTrigger
                  aria-label={t("dayLabel")}
                  className="w-full min-w-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {days.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>{t("timeLabel")}</FieldLabel>
              <Input
                type="time"
                value={draft.time}
                onValueChange={(time) => onChange?.({ ...draft, time })}
              />
            </Field>
            <Field>
              <FieldLabel>{t("deliverLabel")}</FieldLabel>
              <Select
                items={deliveries}
                value={draft.deliver}
                onValueChange={(next) =>
                  next &&
                  onChange?.({
                    ...draft,
                    deliver: next as ScheduleDraft["deliver"],
                  })
                }
              >
                <SelectTrigger
                  aria-label={t("deliverLabel")}
                  className="w-full min-w-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {deliveries.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field orientation="horizontal">
            <Switch
              checked={draft.askFirst}
              onCheckedChange={(askFirst) => onChange?.({ ...draft, askFirst })}
            />
            <div className="grid gap-1">
              <FieldLabel>{t("askLabel")}</FieldLabel>
              <FieldDescription>{t("askDescription")}</FieldDescription>
            </div>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="cancel" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button onClick={onCreate}>{t("create")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** The shape of the loaded page: six rows of the table, then the card of the last run. */
export function SchedulesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <RowsCardSkeleton rows={6} trailing="pill" />
        <Card size="sm">
          <div className="grid gap-1.5">
            <Skeleton shape="line" className="h-3.5 w-56" />
            <Skeleton shape="line" className="h-3 w-40" />
          </div>
          <div className="grid gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton
                key={i}
                shape="line"
                className="h-3.5 w-full max-w-prose"
              />
            ))}
          </div>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
