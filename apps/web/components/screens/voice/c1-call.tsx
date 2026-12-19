"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  ConversationBar,
  type ConversationState,
} from "@eve-super-agent/ui/components/conversation-bar"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { LiveWaveform } from "@eve-super-agent/ui/components/live-waveform"
import {
  Message,
  MessageContent,
  MessageHeader,
} from "@eve-super-agent/ui/components/message"
import {
  Meter,
  MeterIndicator,
  MeterTrack,
} from "@eve-super-agent/ui/components/meter"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { ScreenEmpty, ScreenErrorAlert, type ScreenError } from "../parts"

// C1 · Call screen (/voice): talk to Eve out loud. Before the call, one step: Start call, which asks the browser for
// the microphone. During it, the live transcript fills the column, the head counts the time against the 10-minute cap,
// and the conversation bar at the foot mutes and ends. Extra states: connecting, muted, microphone blocked, the cap
// reached, and voice not set up for the workspace.
// Template: T4 Voice (apps/web/components/voice-call.tsx, app/page.tsx). Ours: the transcript is a conversation column
// like the chat's (T4 shows the steps beside the call), the cap is a bar in the head rather than a bare counter, and a
// blocked microphone says where to allow it instead of failing silently.

export type CallLine = { id: string; speaker: "you" | "eve"; text: string }

export type CallPhase = "idle" | "connecting" | "live" | "ended"

/** What Eve is doing while the call is live: listening to you, thinking, or speaking. */
export type CallActivity = "listening" | "thinking" | "talking"

export type CallViewProps = {
  phase: CallPhase
  lines: readonly CallLine[]
  /** Time spent and the cap, already formatted ("02:41", "10:00"), and the share used (0 to 100). */
  elapsed: string
  limit: string
  used: number
  /** The cap in minutes, for the sentences that name it. */
  minutes?: number
  activity?: CallActivity
  muted?: boolean
  /** The browser refused the microphone: the call cannot start until it is allowed. */
  microphoneBlocked?: boolean
  /** The call ended because it reached the cap. */
  capReached?: boolean
  /** Voice calls are not turned on for this workspace. */
  notConfigured?: boolean
  /** What is missing, in words, and what to do about it; the board's sentence and Open the chat otherwise. */
  notConfiguredDescription?: string
  notConfiguredAction?: ReactNode
  error?: ScreenError
  /** Drawn at the end of the transcript: an approval Eve waits on (C2). */
  prompt?: ReactNode
  /** How many lines come before the prompt; all of them when left out. */
  promptAt?: number
  onStart?: () => void
  onEnd?: () => void
  onMutedChange?: (muted: boolean) => void
  onSendText?: (text: string) => void
  onRetry?: () => void
  onOpenChat?: () => void
}

export function CallView({
  phase,
  lines,
  elapsed,
  limit,
  used,
  minutes = 10,
  activity = "listening",
  muted = false,
  microphoneBlocked,
  capReached,
  notConfigured,
  notConfiguredDescription,
  notConfiguredAction,
  error,
  prompt,
  promptAt,
  onStart,
  onEnd,
  onMutedChange,
  onSendText,
  onRetry,
  onOpenChat,
}: CallViewProps) {
  const t = useTranslations("Screens.C1")
  const noop = () => {}

  if (notConfigured) {
    return (
      <CallColumn>
        <div className="flex flex-1 items-center justify-center py-10">
          <ScreenEmpty
            icon="mic-off"
            title={t("notConfiguredTitle")}
            description={
              notConfiguredDescription ?? t("notConfiguredDescription")
            }
            action={
              notConfiguredAction ?? (
                <Button variant="outline" onClick={onOpenChat}>
                  <Icon name="message-square" />
                  {t("openChat")}
                </Button>
              )
            }
          />
        </div>
      </CallColumn>
    )
  }

  // Before the first call (and after a blocked microphone) the page asks for one thing: start.
  const fresh = phase === "idle" && lines.length === 0 && !error
  const barState: ConversationState =
    phase === "idle" || phase === "ended"
      ? "idle"
      : phase === "connecting"
        ? "connecting"
        : activity

  return (
    <CallColumn>
      {!fresh && (
        <CallHead
          phase={phase}
          muted={muted}
          elapsed={elapsed}
          limit={limit}
          used={used}
          capReached={capReached}
        />
      )}
      <div className="flex min-h-0 flex-1 flex-col">
        {fresh ? (
          <div className="flex flex-1 items-center justify-center py-10">
            {microphoneBlocked ? (
              <ScreenEmpty
                icon="mic-off"
                title={t("blockedTitle")}
                description={t("blockedDescription")}
                action={
                  <Button onClick={onStart}>
                    <Icon name="refresh-cw" />
                    {t("tryAgain")}
                  </Button>
                }
              />
            ) : (
              <ScreenEmpty
                icon="mic"
                title={t("startTitle")}
                description={t("startDescription", { minutes })}
                action={
                  <Button onClick={onStart}>
                    <Icon name="phone" />
                    {t("start")}
                  </Button>
                }
              />
            )}
          </div>
        ) : phase === "connecting" && lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10">
            <div className="h-12 w-60">
              <LiveWaveform
                processing
                height={48}
                labels={{ processing: t("connectingWave") }}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {t("connectingNote")}
            </p>
          </div>
        ) : (
          <Transcript lines={lines} prompt={prompt} promptAt={promptAt} />
        )}
      </div>
      <div className="grid gap-3">
        {error && (
          <ScreenErrorAlert
            error={error}
            title={t("errorTitle")}
            onRetry={barState === "idle" ? undefined : onRetry}
          />
        )}
        {muted && phase === "live" && (
          <Alert variant="warning" appearance="soft">
            <Icon name="mic-off" />
            <AlertTitle>{t("mutedTitle")}</AlertTitle>
            <AlertDescription>{t("mutedDescription")}</AlertDescription>
          </Alert>
        )}
        {capReached && (
          <Alert>
            <Icon name="clock" />
            <AlertTitle>{t("capTitle", { minutes })}</AlertTitle>
            <AlertDescription>{t("capDescription")}</AlertDescription>
          </Alert>
        )}
      </div>
      {!fresh && (
        <div className="-mx-4 -mt-4">
          <ConversationBar
            state={barState}
            muted={muted}
            onMutedChange={onMutedChange ?? noop}
            onStart={onStart ?? noop}
            onEnd={onEnd ?? noop}
            onSendText={onSendText}
            visual={
              <Avatar size="control" aria-hidden="true">
                <AvatarFallback>
                  <Icon name="sparkles" />
                </AvatarFallback>
              </Avatar>
            }
            labels={{
              states: {
                idle: phase === "ended" ? t("bar.ended") : t("bar.idle"),
                connecting: t("bar.connecting"),
                listening: t("bar.listening"),
                thinking: t("bar.thinking"),
                talking: t("bar.talking"),
              },
              mute: t("bar.mute"),
              keyboard: t("bar.keyboard"),
              start: t("bar.start"),
              end: t("bar.end"),
              message: t("bar.message"),
              messagePlaceholder: t("bar.messagePlaceholder"),
              send: t("bar.send"),
              waveform: {
                live: t("bar.waveLive"),
                processing: t("bar.waveProcessing"),
                idle: t("bar.waveIdle"),
              },
            }}
          />
        </div>
      )}
    </CallColumn>
  )
}

/** The call's column: 768px at most, centred, as tall as the panel; only the transcript scrolls. */
function CallColumn({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-4 px-4 pt-4 md:px-6 md:pt-6">
      {children}
    </div>
  )
}

function CallHead({
  phase,
  muted,
  elapsed,
  limit,
  used,
  capReached,
}: {
  phase: CallPhase
  muted: boolean
  elapsed: string
  limit: string
  used: number
  capReached?: boolean
}) {
  const t = useTranslations("Screens.C1")
  const status =
    phase === "connecting"
      ? { variant: "info" as const, label: t("status.connecting") }
      : phase === "live"
        ? muted
          ? { variant: "warning" as const, label: t("status.muted") }
          : { variant: "success" as const, label: t("status.live") }
        : { variant: "secondary" as const, label: t("status.ended") }
  return (
    <Item variant="outline" size="sm">
      <ItemMedia variant="icon">
        <Icon name="phone" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{t("headTitle")}</ItemTitle>
        <ItemDescription>
          {capReached
            ? t("headCapReached", { limit })
            : t("headTime", { elapsed, limit })}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Badge variant={status.variant}>{status.label}</Badge>
      </ItemActions>
      <div className="basis-full">
        <Meter
          value={used}
          aria-label={t("timeUsed")}
          tone={used >= 100 ? "danger" : used >= 80 ? "warning" : "success"}
        >
          <MeterTrack>
            <MeterIndicator />
          </MeterTrack>
        </Meter>
      </div>
    </Item>
  )
}

function Transcript({
  lines,
  prompt,
  promptAt = lines.length,
}: {
  lines: readonly CallLine[]
  prompt?: ReactNode
  promptAt?: number
}) {
  const t = useTranslations("Screens.C1")
  const lineView = (line: CallLine) =>
    line.speaker === "you" ? (
      <Message key={line.id} align="end">
        <MessageContent>
          <MessageHeader>{t("you")}</MessageHeader>
          <Bubble align="end" variant="muted">
            <BubbleContent>{line.text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    ) : (
      <Message key={line.id}>
        <MessageContent>
          <MessageHeader>{t("eve")}</MessageHeader>
          <Bubble variant="ghost">
            <BubbleContent>{line.text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    )
  return (
    // Reversed, so the column opens on the latest lines, as a live transcript does.
    <section
      aria-label={t("transcript")}
      className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto pb-2"
    >
      <div className="flex flex-col gap-4">
        {lines.slice(0, promptAt).map(lineView)}
        {prompt}
        {lines.slice(promptAt).map(lineView)}
      </div>
    </section>
  )
}

/** The shape of a live call: the head with its bar, five lines of transcript, the conversation bar. */
export function CallSkeleton() {
  return (
    <div
      aria-busy="true"
      className="mx-auto flex h-full w-full max-w-3xl flex-col gap-4 px-4 pt-4 md:px-6 md:pt-6"
    >
      <Skeleton shape="block" className="h-[92px] w-full" />
      <div className="flex flex-1 flex-col gap-5">
        <SkeletonLine side="end" width="w-56" />
        <SkeletonLine side="start" width="w-4/5" />
        <SkeletonLine side="end" width="w-40" />
        <SkeletonLine side="start" width="w-3/5" />
        <SkeletonLine side="end" width="w-64" />
      </div>
      <div className="pb-4">
        <Skeleton shape="pill" className="h-14 w-full" />
      </div>
    </div>
  )
}

function SkeletonLine({
  side,
  width,
}: {
  side: "start" | "end"
  width: "w-56" | "w-4/5" | "w-40" | "w-3/5" | "w-64"
}) {
  return (
    <div
      className={
        side === "end"
          ? "flex flex-col items-end gap-2"
          : "flex flex-col items-start gap-2"
      }
    >
      <Skeleton shape="line" className="h-3 w-10" />
      <div className={width}>
        <Skeleton shape="block" className="h-10 w-full" />
      </div>
    </div>
  )
}
