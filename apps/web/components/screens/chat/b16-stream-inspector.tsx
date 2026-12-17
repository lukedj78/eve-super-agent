"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import {
  Stat,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"
import { Trace } from "@eve-super-agent/ui/components/trace"

import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B16 · Stream inspector, developer view (US-5, admin only): under a reply, the events of its stream as they came in,
// with the model, the time and the tokens, for whoever sets the agent up. Follows T6 (the stream's raw events beside
// the chat). Ours: it is a card under the message it explains, not a separate page, marked as an admin view; the
// figures sit on top, the events in a log that can be copied, a failed event in the error colour; while the reply
// streams, the log grows and the figures say so.

export type StreamEvent = {
  at: string
  kind: string
  detail: string
  failed?: boolean
}

export type StreamInspection = {
  request: string
  reply: readonly string[]
  steps: readonly string[]
  runId: string
  model: string
  latency: string
  tokens: string
  cost: string
  events: readonly StreamEvent[]
}

export function StreamInspectorView({
  inspection,
  state = "finished",
}: {
  inspection: StreamInspection
  state?: "finished" | "streaming" | "failed"
}) {
  const t = useTranslations("Screens.B16")
  const streaming = state === "streaming"
  const log = inspection.events
    .map((event) => `${event.at}  ${event.kind.padEnd(7)} ${event.detail}`)
    .join("\n")
  return (
    <ConversationColumn composer={<ComposerShape busy={streaming} />}>
      <UserMessage text={inspection.request} />
      <AssistantMessage
        text={
          state === "finished" ? inspection.reply : inspection.reply.slice(0, 1)
        }
        before={
          <Trace>
            {inspection.steps.map((step, index) => (
              <StepLine
                key={step}
                status={
                  state === "failed" && index === inspection.steps.length - 1
                    ? "error"
                    : streaming && index === inspection.steps.length - 1
                      ? "running"
                      : undefined
                }
              >
                {step}
              </StepLine>
            ))}
          </Trace>
        }
      >
        <Card size="sm">
          <CardHeader>
            <CardTitle render={<h3 />}>{t("title")}</CardTitle>
            <CardDescription>
              {t("description", { run: inspection.runId })}
            </CardDescription>
            <CardAction>
              <div className="flex gap-1.5">
                <Badge variant="violet">{t("admin")}</Badge>
                {state === "failed" ? (
                  <Badge variant="destructive">{t("failed")}</Badge>
                ) : streaming ? (
                  <Badge variant="info">{t("streaming")}</Badge>
                ) : (
                  <Badge variant="success">{t("finished")}</Badge>
                )}
              </div>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              <StatGroup
                aria-label={t("figures")}
                className="grid-cols-2 md:grid-cols-4"
              >
                <Stat size="xs">
                  <StatLabel>{t("model")}</StatLabel>
                  <StatValue>{inspection.model}</StatValue>
                </Stat>
                <Stat size="xs">
                  <StatLabel>{t("latency")}</StatLabel>
                  <StatValue>{streaming ? "…" : inspection.latency}</StatValue>
                </Stat>
                <Stat size="xs">
                  <StatLabel>{t("tokens")}</StatLabel>
                  <StatValue>{streaming ? "…" : inspection.tokens}</StatValue>
                </Stat>
                <Stat size="xs">
                  <StatLabel>{t("cost")}</StatLabel>
                  <StatValue>{streaming ? "…" : inspection.cost}</StatValue>
                </Stat>
              </StatGroup>
              <CodeBlock size="sm" variant="muted">
                <CodeBlockHeader>
                  <CodeBlockTitle>
                    {t("events", { count: inspection.events.length })}
                  </CodeBlockTitle>
                  <CodeBlockActions shown="always">
                    <CodeBlockCopyButton
                      value={log}
                      labels={{ copy: t("copy"), copied: t("copied") }}
                    />
                  </CodeBlockActions>
                </CodeBlockHeader>
                <CodeBlockContent wrap>
                  {inspection.events.map((event, index) => (
                    <CodeBlockLine
                      key={index}
                      variant={event.failed ? "error" : "default"}
                    >
                      {`${event.at}  ${event.kind.padEnd(7)} ${event.detail}`}
                    </CodeBlockLine>
                  ))}
                </CodeBlockContent>
              </CodeBlock>
            </div>
          </CardContent>
        </Card>
      </AssistantMessage>
    </ConversationColumn>
  )
}
