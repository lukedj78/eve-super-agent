"use client"

import { Fragment, useState, useSyncExternalStore } from "react"
import { useLocale, useTranslations } from "next-intl"
import type {
  EveMessage,
  EveMessagePart,
  EveToolPart,
  Interaction,
} from "eve/react"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Message, MessageContent } from "@eve-super-agent/ui/components/message"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
  type TraceStatus,
} from "@eve-super-agent/ui/components/trace"

import { StreamInspectorCard } from "@/components/screens/chat/b16-stream-inspector"
import type { TurnInspection } from "@/lib/chat/inspect"
import {
  browserCardOf,
  connectOfferOf,
  sourcesOf,
} from "@/lib/chat/answer-parts"
import { resultOf } from "@/lib/chat/results"
import { workAskOf, workOutcomeOf } from "@/lib/chat/work-cards"

import { AppConnectCard } from "./app-connect-card"
import { BrowserCard } from "./browser-card"
import { Attachments } from "./attachments"
import type { ChatUsage } from "@/components/screens/chat/b2-usage-limit"

import { EvidenceCard } from "./evidence-card"
import { InteractionCard, type Answer } from "./interaction-card"
import { Markdown } from "./markdown"
import { MessageActions } from "./message-actions"
import {
  ResultCard,
  ResultCardFallback,
  ResultCardSkeleton,
} from "./result-card"
import { WorkCard } from "./work-card"

export type { Answer } from "./interaction-card"

/** The tool that draws a card from what the model writes (B9): its card's shape shows while it runs. */
const RENDER_UI = "render_ui"
const RUNNING = new Set<EveToolPart["state"]>([
  "streaming",
  "requested",
  "running",
])

const statusOf: Record<EveToolPart["state"], TraceStatus | undefined> = {
  streaming: "running",
  requested: "running",
  running: "running",
  approval: "running",
  blocked: "running",
  completed: undefined,
  failed: "error",
  rejected: "error",
  cancelled: "error",
}

function StatusIcon({ status }: { status?: TraceStatus }) {
  return (
    <Icon
      name={
        status === "running"
          ? "loader-circle"
          : status === "error"
            ? "circle-alert"
            : "circle-check"
      }
    />
  )
}

function ToolLine({ part }: { part: EveToolPart }) {
  const t = useTranslations("Chat.tool")
  const status = statusOf[part.state]
  // A failed call says what failed in words (B5), not only that it failed.
  const detail =
    part.state === "failed" && part.error?.message
      ? part.error.message
      : t(part.state)
  return (
    <TraceLine status={status}>
      <TraceIcon>
        <StatusIcon status={status} />
      </TraceIcon>
      <TraceTitle>
        {part.label}
        <span className="text-muted-foreground"> · {detail}</span>
      </TraceTitle>
    </TraceLine>
  )
}

/** The calls of one run, folded under "N steps" (B5): open while one is still working or one failed. */
function ToolGroup({ parts }: { parts: EveToolPart[] }) {
  const t = useTranslations("Screens.B5")
  const working = parts.some((part) => statusOf[part.state] === "running")
  const failed = parts.some((part) => statusOf[part.state] === "error")
  if (parts.length === 1) return <ToolLine part={parts[0]!} />
  return (
    <TraceCollapsible defaultOpen={working || failed}>
      <TraceCollapsibleTrigger>
        <TraceLine status={working ? "running" : failed ? "error" : undefined}>
          <TraceIcon>
            <Icon name={working ? "loader-circle" : "wrench"} />
          </TraceIcon>
          <TraceTitle>{t("steps", { count: parts.length })}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Trace>
          {parts.map((part) => (
            <ToolLine key={part.callId} part={part} />
          ))}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function Reasoning({ text, streaming }: { text: string; streaming: boolean }) {
  const t = useTranslations("Chat")
  const status = streaming ? "running" : undefined
  return (
    <TraceCollapsible defaultOpen={false}>
      <TraceCollapsibleTrigger>
        <TraceLine status={status}>
          <TraceIcon>
            <StatusIcon status={status} />
          </TraceIcon>
          <TraceTitle>{streaming ? t("thinking") : t("thought")}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>{text}</TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

const stayPut = () => () => {}

type Block =
  | { kind: "steps"; parts: EveMessagePart[] }
  | { kind: "text"; text: string }
  | { kind: "interaction"; interaction: Interaction }

/**
 * Runs of steps (reasoning, tool calls) between the texts are one Trace each, as in the ui-agent chat. A
 * tool call's open approval is drawn under the run it belongs to, not in the middle of it.
 */
function blocksOf(parts: readonly EveMessagePart[]): Block[] {
  const blocks: Block[] = []
  let asked: Interaction[] = []
  const flush = () => {
    for (const interaction of asked)
      blocks.push({ kind: "interaction", interaction })
    asked = []
  }
  for (const part of parts) {
    if (part.type === "reasoning" || (part.type === "tool" && !part.hidden)) {
      const last = blocks.at(-1)
      if (last?.kind === "steps") last.parts.push(part)
      else blocks.push({ kind: "steps", parts: [part] })
      // Work Eve asks about first (E7, E9, E11) is approved on its own card, drawn with the call.
      if (part.type === "tool" && part.interaction && !workAskOf(part.input)) {
        asked.push(part.interaction)
      }
      continue
    }
    flush()
    if (part.type === "text") {
      if (part.text.trim()) blocks.push({ kind: "text", text: part.text })
    } else if (part.type === "interaction") {
      blocks.push({ kind: "interaction", interaction: part })
    }
  }
  flush()
  return blocks
}

export function MessageView({
  message,
  onAnswer,
  onSay,
  answering,
  latest = false,
  inspection,
  usage,
}: {
  message: EveMessage
  onAnswer: (answer: Answer) => void
  /** Sends a message as the person: what a work card offers once the work stopped. */
  onSay: (text: string) => void
  answering: boolean
  /** The conversation's last reply: its cards speak for the person (Skip, removing a source). */
  latest?: boolean
  /** For an admin, on the last message of a turn: the turn's stream (B16), opened from under the reply. */
  inspection?: TurnInspection | undefined
  /** What the chat has spent so far, for a usage-limit card (B2). */
  usage?: ChatUsage | undefined
}) {
  const t = useTranslations("Chat.message")
  const locale = useLocale()
  const [inspecting, setInspecting] = useState(false)
  // The page's own address, so a source in the app opens in place; none while the server renders.
  const origin = useSyncExternalStore(
    stayPut,
    () => window.location.origin,
    () => ""
  )
  if (message.role === "user") {
    const text = message.parts
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join("\n\n")
    const files = message.parts.flatMap((part) =>
      part.type === "file"
        ? [
            {
              name: part.filename ?? part.mediaType,
              type: part.mediaType,
              size: part.size,
            },
          ]
        : []
    )
    return (
      <Message align="end">
        <MessageContent>
          <Attachments files={files} locale={locale} label={t("files")} />
          {text && (
            <Bubble align="end" variant="muted">
              <BubbleContent>{text}</BubbleContent>
            </Bubble>
          )}
        </MessageContent>
      </Message>
    )
  }
  const streaming = message.metadata?.status === "streaming"
  const written = message.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n\n")
  const sources = streaming ? [] : sourcesOf(message.parts, origin)
  return (
    <Message>
      <MessageContent>
        {blocksOf(message.parts).map((block, index) => {
          if (block.kind === "text")
            return <Markdown key={index} text={block.text} />
          if (block.kind === "interaction") {
            return (
              <InteractionCard
                key={block.interaction.interactionId}
                interaction={block.interaction}
                onAnswer={onAnswer}
                disabled={answering}
                usage={usage}
              />
            )
          }
          // Reasoning reads first, then the calls it led to.
          const tools = block.parts.filter(
            (part): part is EveToolPart => part.type === "tool"
          )
          return (
            <Fragment key={index}>
              <Trace>
                {block.parts.map((part, at) =>
                  part.type === "reasoning" ? (
                    <Reasoning
                      key={part.id ?? at}
                      text={part.text}
                      streaming={streaming && part.state === "streaming"}
                    />
                  ) : null
                )}
                {tools.length > 0 && <ToolGroup parts={tools} />}
              </Trace>
              {tools.map((part) => {
                const ask = workAskOf(part.input)
                const outcome =
                  part.state === "completed" ? workOutcomeOf(part.output) : null
                if (ask || outcome)
                  return (
                    <WorkCard
                      key={part.callId}
                      part={part}
                      ask={ask}
                      outcome={outcome}
                      onAnswer={onAnswer}
                      answering={answering}
                      onSay={onSay}
                    />
                  )
                const offer =
                  part.state === "completed"
                    ? connectOfferOf(part.output)
                    : null
                if (offer)
                  return (
                    <AppConnectCard
                      key={part.callId}
                      offer={offer}
                      latest={latest}
                      disabled={answering}
                      onSay={onSay}
                    />
                  )
                const browser =
                  part.state === "completed" ? browserCardOf(part.output) : null
                if (browser)
                  return (
                    <BrowserCard
                      key={part.callId}
                      card={browser}
                      latest={latest}
                    />
                  )
                if (part.name === RENDER_UI && RUNNING.has(part.state))
                  return <ResultCardSkeleton key={part.callId} chart />
                const result =
                  part.state === "completed" ? resultOf(part.output) : null
                if (result)
                  return <ResultCard key={part.callId} result={result} />
                // A card Eve meant to draw and could not: the plain answer stands, with a note.
                return part.name === RENDER_UI && !RUNNING.has(part.state) ? (
                  <ResultCardFallback key={part.callId} />
                ) : null
              })}
            </Fragment>
          )
        })}
        {sources.length > 0 && (
          <EvidenceCard
            items={sources.map((source) => ({
              id: `${source.n}`,
              n: source.n,
              title: source.title,
              detail: source.where,
              icon: "file-text",
              ...(source.href ? { href: source.href } : {}),
            }))}
            onRemove={
              latest && !answering
                ? (item) =>
                    onSay(t("leaveOut", { n: item.n ?? 0, title: item.title }))
                : undefined
            }
          />
        )}
        {((!streaming && written.trim()) || inspection) && (
          <MessageActions
            text={!streaming && written.trim() ? written : undefined}
            inspect={
              inspection
                ? {
                    open: inspecting,
                    onToggle: () => setInspecting((open) => !open),
                  }
                : undefined
            }
          />
        )}
        {inspection && inspecting && (
          <StreamInspectorCard
            inspection={inspection.figures}
            state={inspection.state}
          />
        )}
      </MessageContent>
    </Message>
  )
}
