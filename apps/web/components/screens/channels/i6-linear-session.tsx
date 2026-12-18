"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Trace,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"

import {
  ChannelMock,
  ThreadActions,
  ThreadMessage,
  ThreadText,
  type Speaker,
} from "./channel-parts"

// I6 · Linear agent session (channel: linear). Assigned an issue, Eve works in the issue's own session: it says the
// plan, shows each step as it goes (read, found, edited, tested) and stops before the one step that needs a person,
// opening the pull request, with the two buttons in the issue. Follows T12 (stations and approval that depends on
// trust) and T13 (Linear as a channel). Ours: the waiting step is in the list where it happens, and the approval is
// a button in the issue rather than a trip to another tool.

export type SessionStep = {
  title: string
  detail?: string
  status: "done" | "waiting"
}

export type LinearSession = {
  issue: { key: string; title: string; state: string }
  ask: { from: Speaker; time: string; text: string }
  eve: Speaker
  plan: { time: string; text: string; steps: readonly SessionStep[] }
  ready: { time: string; text: string }
}

export function LinearSessionView({
  session,
  onApprove,
  onDecline,
}: {
  session: LinearSession
  onApprove?: () => void
  onDecline?: () => void
}) {
  const t = useTranslations("Screens.I6")
  const { issue, ask, plan, ready } = session
  return (
    <ChannelMock
      icon="ticket"
      channel={t("channel")}
      place={`${issue.key} · ${issue.title}`}
      action={<Badge variant="info">{issue.state}</Badge>}
    >
      <ThreadMessage from={ask.from} time={ask.time}>
        <ThreadText text={ask.text} />
      </ThreadMessage>
      <ThreadMessage from={session.eve} time={plan.time}>
        <ThreadText text={plan.text} />
        <Trace aria-label={t("steps")}>
          {plan.steps.map((step) => (
            <TraceLine
              key={step.title}
              status={step.status === "waiting" ? "pending" : undefined}
            >
              <TraceIcon>
                <Icon
                  name={step.status === "waiting" ? "clock" : "circle-check"}
                />
              </TraceIcon>
              <TraceTitle>{step.title}</TraceTitle>
              {step.status === "waiting" ? (
                <TraceDescription>{t("waiting")}</TraceDescription>
              ) : (
                step.detail && (
                  <TraceDescription>{step.detail}</TraceDescription>
                )
              )}
            </TraceLine>
          ))}
        </Trace>
      </ThreadMessage>
      <ThreadMessage from={session.eve} time={ready.time}>
        <ThreadText text={ready.text} />
        <ThreadActions>
          <Button size="sm" onClick={onApprove}>
            <Icon name="check" />
            {t("openPr")}
          </Button>
          <Button size="sm" variant="outline" onClick={onDecline}>
            {t("notNow")}
          </Button>
        </ThreadActions>
      </ThreadMessage>
    </ChannelMock>
  )
}
