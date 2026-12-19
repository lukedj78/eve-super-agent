"use client"

import { useId } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eve-super-agent/ui/components/empty"
import { Icon } from "@eve-super-agent/ui/components/icon"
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
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@eve-super-agent/ui/components/sheet"
import {
  Stat,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"
import {
  Trace,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"

import type { ChatUsage } from "./b2-usage-limit"

// B2 · The chat's activity (T28's panel, our own): what Eve did in this chat, for the person who is in it. What it
// spent (new input, output, cost when the provider gives it), the subtasks it started (a helper agent's or a long
// tool's) and every step it took, in order, with how long each took. Read from the session the page already has:
// nothing is asked of the server. DESIGN.md, "La conversazione, stati in più (B2)".

export type ActivityState = "running" | "waiting" | "done" | "failed" | "stopped"

export type ActivityStep = {
  id: string
  label: string
  state: ActivityState
  seconds?: number
}

export type ActivitySubtask = {
  id: string
  name: string
  kind: "agent" | "tool"
  state: Exclude<ActivityState, "waiting">
  seconds?: number
}

export type ChatActivity = {
  usage: ChatUsage
  steps: readonly ActivityStep[]
  subtasks: readonly ActivitySubtask[]
}

const BADGE = {
  running: "secondary",
  waiting: "warning",
  done: "success",
  failed: "destructive",
  stopped: "secondary",
} as const

function useFormats() {
  const locale = useLocale()
  return {
    compact: new Intl.NumberFormat(locale, {
      notation: "compact",
      maximumFractionDigits: 1,
    }),
    money: new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }),
    seconds: new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "second",
      unitDisplay: "narrow",
      maximumFractionDigits: 1,
    }),
  }
}

/** The panel's content: usage, subtasks, steps. The board draws it alone, the chat in its sheet. */
export function ActivityPanel({ activity }: Readonly<{ activity: ChatActivity }>) {
  const t = useTranslations("Screens.B2.activity")
  const tUsage = useTranslations("Screens.B2")
  const format = useFormats()
  const { usage, steps, subtasks } = activity
  const id = useId()
  // A step that took less than a second says so, not "0s".
  const took = (value?: number) =>
    value === undefined
      ? undefined
      : value < 1
        ? t("underSecond")
        : format.seconds.format(value)
  return (
    <div className="grid gap-8">
      <section aria-labelledby={`${id}-usage`} className="grid gap-3">
        <h3 id={`${id}-usage`} className="m-0 eyebrow">
          {t("usage")}
        </h3>
        <StatGroup aria-labelledby={`${id}-usage`} className="grid-cols-3">
          <Stat size="xs">
            <StatLabel>{tUsage("input")}</StatLabel>
            <StatValue>
              {tUsage("tokens", { count: format.compact.format(usage.input) })}
            </StatValue>
          </Stat>
          <Stat size="xs">
            <StatLabel>{tUsage("output")}</StatLabel>
            <StatValue>
              {tUsage("tokens", { count: format.compact.format(usage.output) })}
            </StatValue>
          </Stat>
          <Stat size="xs">
            <StatLabel>{tUsage("cost")}</StatLabel>
            <StatValue>
              {usage.costUsd === undefined
                ? tUsage("notReported")
                : format.money.format(usage.costUsd)}
            </StatValue>
          </Stat>
        </StatGroup>
      </section>
      <section aria-labelledby={`${id}-subtasks`} className="grid gap-3">
        <h3 id={`${id}-subtasks`} className="m-0 eyebrow">
          {t("subtasks")}
        </h3>
        {subtasks.length === 0 ? (
          <Empty size="sm">
            <EmptyHeader>
              <EmptyTitle render={<h4 />}>{t("noSubtasks")}</EmptyTitle>
              <EmptyDescription>{t("noSubtasksDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup>
            {subtasks.map((task) => (
              <Item key={task.id} variant="outline" size="sm">
                <ItemMedia variant="icon">
                  <Icon name={task.kind === "agent" ? "bot" : "wrench"} />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{task.name}</ItemTitle>
                  <ItemDescription>
                    {t(task.kind === "agent" ? "helper" : "longTool")}
                    {took(task.seconds) ? ` · ${took(task.seconds)}` : ""}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant={BADGE[task.state]}>{t(`state.${task.state}`)}</Badge>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </section>
      <section aria-labelledby={`${id}-steps`} className="grid gap-3">
        <h3 id={`${id}-steps`} className="m-0 eyebrow">
          {t("steps", { count: steps.length })}
        </h3>
        {steps.length === 0 ? (
          <Empty size="sm">
            <EmptyHeader>
              <EmptyTitle render={<h4 />}>{t("noSteps")}</EmptyTitle>
              <EmptyDescription>{t("noStepsDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Trace>
            {steps.map((step) => (
              <TraceLine
                key={step.id}
                {...(step.state === "running"
                  ? { status: "running" as const }
                  : step.state === "failed"
                    ? { status: "error" as const }
                    : {})}
              >
                <TraceIcon>
                  <Icon
                    name={
                      step.state === "failed"
                        ? "circle-alert"
                        : step.state === "waiting"
                          ? "hand"
                          : step.state === "stopped"
                            ? "ban"
                            : "wrench"
                    }
                  />
                </TraceIcon>
                <TraceTitle>{step.label}</TraceTitle>
                <TraceDescription>
                  {step.state === "done" && took(step.seconds)
                    ? took(step.seconds)
                    : t(`state.${step.state}`)}
                </TraceDescription>
              </TraceLine>
            ))}
          </Trace>
        )}
      </section>
    </div>
  )
}

/** "Activity" in the chat's top bar: the panel in a sheet beside the chat, from the bottom on a phone. */
export function ActivitySheet({
  activity,
  open,
  onOpenChange,
  trigger = true,
}: Readonly<{
  activity: ChatActivity
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** The board draws the sheet open over the conversation, its trigger in the top bar it does not have. */
  trigger?: boolean
}>) {
  const t = useTranslations("Screens.B2.activity")
  const running = activity.steps.some((step) => step.state === "running")
  return (
    <Sheet
      phoneSide="bottom"
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange ? { onOpenChange } : {})}
    >
      {trigger && (
        <SheetTrigger variant="outline" size="sm">
          <Icon name="chart-no-axes-column" />
          <span className="max-sm:sr-only">{t("title")}</span>
          {running && <span className="sr-only">{t("running")}</span>}
        </SheetTrigger>
      )}
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <ActivityPanel activity={activity} />
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
