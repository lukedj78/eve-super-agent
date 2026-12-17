"use client"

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

import { Attachments } from "./attachments"
import { InteractionCard } from "./interaction-card"
import { Markdown } from "./markdown"
import { MessageActions } from "./message-actions"

export type Answer = { interactionId: string; optionId: string }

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
  return (
    <TraceLine status={status}>
      <TraceIcon>
        <StatusIcon status={status} />
      </TraceIcon>
      <TraceTitle>
        {part.label} · {t(part.state)}
      </TraceTitle>
    </TraceLine>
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
      if (
        part.type === "tool" &&
        part.interaction &&
        part.interaction.request.kind !== "sign-in"
      ) {
        asked.push(part.interaction)
      }
      continue
    }
    flush()
    if (part.type === "text") {
      if (part.text.trim()) blocks.push({ kind: "text", text: part.text })
    } else if (part.type === "interaction" && part.request.kind !== "sign-in") {
      blocks.push({ kind: "interaction", interaction: part })
    }
  }
  flush()
  return blocks
}

export function MessageView({
  message,
  onAnswer,
  answering,
}: {
  message: EveMessage
  onAnswer: (answer: Answer) => void
  answering: boolean
}) {
  const t = useTranslations("Chat.message")
  const locale = useLocale()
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
              />
            )
          }
          // Reasoning reads first, then the calls it led to.
          const ordered = [...block.parts].sort(
            (a, b) =>
              Number(b.type === "reasoning") - Number(a.type === "reasoning")
          )
          return (
            <Trace key={index}>
              {ordered.map((part, at) =>
                part.type === "tool" ? (
                  <ToolLine key={part.callId} part={part} />
                ) : part.type === "reasoning" ? (
                  <Reasoning
                    key={part.id ?? at}
                    text={part.text}
                    streaming={streaming && part.state === "streaming"}
                  />
                ) : null
              )}
            </Trace>
          )
        })}
        {!streaming && written.trim() && <MessageActions text={written} />}
      </MessageContent>
    </Message>
  )
}
