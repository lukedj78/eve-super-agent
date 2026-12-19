"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Message, MessageContent } from "@eve-super-agent/ui/components/message"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Trace,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"
import { Typeset } from "@eve-super-agent/ui/components/typography"
import { PromptForm } from "@/components/blocks/_shared/prompt-form"

import { ScreenEmpty, ScreenErrorAlert, type ScreenError } from "../parts"
import {
  CaptureAddress,
  CaptureHistory,
  CaptureScreen,
  type CaptureDevice,
  type CapturePicture,
  type CaptureShot,
} from "./capture"

// D1 · Chat with a browser capture panel (/browser/[id]): a chat where Eve works in a browser or on a desktop. The
// conversation keeps its 768px column on the left; on the right the capture panel shows where Eve is (address or
// window), what it is doing, the live screen and the screenshots taken so far, with Take over. The panel can float
// over the chat instead (a small window, expandable), and a past screenshot can be opened with Back to live.
// Template: T22 BELL Stack (app/chat.tsx: status and capture panel) and T25 Computer Use (live-view.tsx: floating
// screen, past screenshots, desktop as well as browser). Ours: one panel for both devices, docked by default and
// floating on request; on a phone the screen sits above the conversation.

export type BrowserStep = {
  id: string
  label: string
  status: "done" | "running" | "error"
}

export type BrowserTurn =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "eve"; steps?: readonly BrowserStep[]; text?: string }

export type BrowserStatus = "working" | "waiting" | "done" | "stopped"

export type BrowserSession = {
  title: string
  device: CaptureDevice
  status: BrowserStatus
  /** The address (browser) or the window's name (desktop) on screen. */
  location?: string
  /** The live view of Eve's browser, while it works. */
  live?: string
  turns: readonly BrowserTurn[]
  shots: readonly CaptureShot[]
}

export function BrowserSessionView({
  session,
  viewing,
  layout = "docked",
  error,
  prompt,
  devicePreference = "auto",
  onSend,
  onStop,
  onTakeOver,
  onSelectShot,
  onBackToLive,
  onLayoutChange,
  onDeviceChange,
  onRetry,
}: {
  session: BrowserSession
  /** The screenshot on screen; none while the screen is live. */
  viewing?: string
  /** `docked`: the panel beside the chat. `floating`: a small window over it. */
  layout?: "docked" | "floating"
  error?: ScreenError
  /** A question Eve waits on (D3), drawn after the last turn. */
  prompt?: ReactNode
  /** Where the person asked Eve to work, before the first step. */
  devicePreference?: CaptureDevice | "auto"
  onSend?: (text: string) => void
  onStop?: () => void
  onTakeOver?: () => void
  onSelectShot?: (id: string) => void
  onBackToLive?: () => void
  onLayoutChange?: (layout: "docked" | "floating") => void
  onDeviceChange?: (device: CaptureDevice | "auto") => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.D1")
  const noop = () => {}
  const busy = session.status === "working"
  const fresh = session.turns.length === 0 && session.shots.length === 0

  const composer = (
    <div className="mx-auto w-full max-w-3xl px-4 pb-4 md:px-6">
      <PromptForm
        busy={busy}
        onSubmit={onSend ?? noop}
        onStop={onStop ?? noop}
        modes={[]}
        label={t("message")}
        placeholder={fresh ? t("placeholderFirst") : t("placeholder")}
        sendLabel={t("send")}
        stopLabel={t("stop")}
      />
    </div>
  )

  if (error)
    return (
      <div className="mx-auto w-full max-w-3xl px-4 pt-6 md:px-6">
        <ScreenErrorAlert
          error={error}
          title={t("errorTitle")}
          onRetry={onRetry}
        />
      </div>
    )

  const panel = (
    <CapturePanel
      session={session}
      viewing={viewing}
      floating={layout === "floating"}
      onTakeOver={onTakeOver}
      onSelectShot={onSelectShot}
      onBackToLive={onBackToLive}
      onLayoutChange={onLayoutChange}
    />
  )

  return (
    <div className="relative flex h-full min-h-0 flex-col md:flex-row">
      <section
        aria-label={t("conversation")}
        className="order-2 flex min-h-0 flex-1 flex-col md:order-1"
      >
        {/* Focusable: on a phone the turns can scroll under the screen, and the keyboard scrolls them too. */}
        <div
          tabIndex={0}
          className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:px-6">
            {session.turns.map((turn) => (
              <Turn key={turn.id} turn={turn} />
            ))}
            {prompt}
          </div>
        </div>
        {composer}
      </section>
      {fresh ? (
        <aside
          aria-label={t("panel")}
          className="order-1 flex flex-none flex-col justify-center border-border-muted p-4 max-md:border-b md:order-2 md:w-120 md:border-s md:p-6"
        >
          <ScreenEmpty
            icon="globe"
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={
              <SegmentedControl
                aria-label={t("device")}
                defaultValue={devicePreference}
                onValueChange={(next) =>
                  next && onDeviceChange?.(next as CaptureDevice | "auto")
                }
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="auto">
                  {t("auto")}
                </SegmentedControlItem>
                <SegmentedControlItem value="browser">
                  {t("browser")}
                </SegmentedControlItem>
                <SegmentedControlItem value="desktop">
                  {t("desktop")}
                </SegmentedControlItem>
              </SegmentedControl>
            }
          />
        </aside>
      ) : layout === "docked" ? (
        <aside
          aria-label={t("panel")}
          className="order-1 flex flex-none flex-col gap-3 overflow-y-auto border-border-muted p-4 *:flex-none max-md:max-h-[55%] max-md:border-b md:order-2 md:w-120 md:border-s md:p-6"
        >
          {panel}
        </aside>
      ) : (
        <div className="absolute inset-x-4 top-4 z-10 md:inset-x-auto md:end-6 md:top-6 md:w-80">
          {panel}
        </div>
      )}
    </div>
  )
}

function Turn({ turn }: { turn: BrowserTurn }) {
  const t = useTranslations("Screens.D1")
  if (turn.role === "user")
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent>{turn.text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    )
  return (
    <Message>
      <MessageContent>
        {turn.steps && turn.steps.length > 0 && (
          <Trace>
            {turn.steps.map((step) => (
              <TraceLine
                key={step.id}
                status={step.status === "done" ? undefined : step.status}
              >
                <TraceIcon>
                  <Icon
                    name={
                      step.status === "running"
                        ? "loader-circle"
                        : step.status === "error"
                          ? "circle-alert"
                          : "circle-check"
                    }
                  />
                </TraceIcon>
                <TraceTitle>
                  {step.label} · {t(`step.${step.status}`)}
                </TraceTitle>
              </TraceLine>
            ))}
          </Trace>
        )}
        {turn.text && (
          <Typeset preset="chat">
            <p>{turn.text}</p>
          </Typeset>
        )}
      </MessageContent>
    </Message>
  )
}

const statusVariant = {
  working: "info",
  waiting: "warning",
  done: "success",
  stopped: "secondary",
} as const

/** The capture panel: where Eve is, what it is doing, the screen, the screenshots so far. */
function CapturePanel({
  session,
  viewing,
  floating,
  onTakeOver,
  onSelectShot,
  onBackToLive,
  onLayoutChange,
}: {
  session: BrowserSession
  viewing?: string
  floating: boolean
  onTakeOver?: () => void
  onSelectShot?: (id: string) => void
  onBackToLive?: () => void
  onLayoutChange?: (layout: "docked" | "floating") => void
}) {
  const t = useTranslations("Screens.D1")
  const shot = session.shots.find((s) => s.id === viewing)
  const index = shot ? session.shots.indexOf(shot) + 1 : 0
  const location = shot?.label ?? session.location ?? ""
  const head = (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">
        <Icon name={session.device === "browser" ? "globe" : "monitor"} />
        {t(session.device)}
      </Badge>
      {shot ? (
        <Badge variant="outline">
          <Icon name="images" />
          {t("past", { time: shot.time, index, total: session.shots.length })}
        </Badge>
      ) : (
        <Badge variant={statusVariant[session.status]}>
          {t(`status.${session.status}`)}
        </Badge>
      )}
      <div className="ms-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={floating ? t("dock") : t("float")}
          onClick={() => onLayoutChange?.(floating ? "docked" : "floating")}
        >
          <Icon name={floating ? "columns-2" : "external-link"} />
        </Button>
      </div>
    </div>
  )
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {shot ? (
        <Button variant="outline" size="sm" onClick={onBackToLive}>
          <Icon name="rotate-ccw" />
          {t("backToLive")}
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={onTakeOver}>
          <Icon name="hand" />
          {t("takeOver")}
        </Button>
      )}
      <span className="text-caption text-muted-foreground">
        {t("shots", { count: session.shots.length })}
      </span>
    </div>
  )
  const screenLabel = shot
    ? t("screenPast", { time: shot.time, location })
    : t("screenLive", { location })
  // A past screenshot shows its picture; live, the browser's live view while Eve works, else its last picture.
  const last = session.shots.at(-1)
  const working = session.status === "working" || session.status === "waiting"
  const picture: CapturePicture | undefined = shot
    ? shot.src
      ? { kind: "image", src: shot.src }
      : undefined
    : session.live && working
      ? { kind: "live", src: session.live }
      : last?.src
        ? { kind: "image", src: last.src }
        : undefined

  if (floating)
    return (
      <Card size="sm" aria-label={t("panel")} role="region">
        <CardHeader>{head}</CardHeader>
        <CardContent>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
            <CaptureScreen
              device={session.device}
              label={screenLabel}
              picture={picture}
              framed
            />
            <p className="truncate text-caption text-muted-foreground">
              {location}
            </p>
            <div className="max-md:hidden">
              <CaptureHistory
                shots={session.shots}
                viewing={viewing}
                onSelect={onSelectShot}
              />
            </div>
            {actions}
          </div>
        </CardContent>
      </Card>
    )

  return (
    <>
      <h2 className="sr-only">{t("panel")}</h2>
      {head}
      <CaptureAddress device={session.device} location={location} />
      <CaptureScreen
        device={session.device}
        label={screenLabel}
        picture={picture}
      />
      {actions}
      <div className="grid gap-2">
        <h3 className="m-0 eyebrow">{t("earlier")}</h3>
        <CaptureHistory
          shots={session.shots}
          viewing={viewing}
          onSelect={onSelectShot}
        />
      </div>
    </>
  )
}

/** The shape of a session: three turns and the composer on the left, the panel with its screen on the right. */
export function BrowserSessionSkeleton() {
  return (
    <div aria-busy="true" className="flex h-full min-h-0 flex-col md:flex-row">
      <div className="order-2 flex min-h-0 flex-1 flex-col md:order-1">
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 md:px-6">
          <div className="flex justify-end">
            <Skeleton shape="block" className="h-10 w-72" />
          </div>
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-3.5 w-48" />
            <Skeleton shape="line" className="h-3.5 w-56" />
            <Skeleton shape="line" className="h-3.5 w-4/5" />
          </div>
          <div className="flex justify-end">
            <Skeleton shape="block" className="h-10 w-56" />
          </div>
        </div>
        <div className="mx-auto w-full max-w-3xl px-4 pb-4 md:px-6">
          <Skeleton shape="block" className="h-24 w-full" />
        </div>
      </div>
      <div className="order-1 flex flex-none flex-col gap-3 border-border-muted p-4 max-md:border-b md:order-2 md:w-120 md:border-s md:p-6">
        <div className="flex gap-2">
          <Skeleton shape="pill" className="h-6 w-20" />
          <Skeleton shape="pill" className="h-6 w-20" />
        </div>
        <Skeleton shape="field" className="w-full" />
        <Skeleton shape="block" className="aspect-16/10 w-full" />
        <Skeleton shape="field" className="w-32" />
        <div className="flex gap-2 max-md:hidden">
          <Skeleton shape="block" className="h-14 w-18" />
          <Skeleton shape="block" className="h-14 w-18" />
          <Skeleton shape="block" className="h-14 w-18" />
          <Skeleton shape="block" className="h-14 w-18" />
        </div>
      </div>
    </div>
  )
}
