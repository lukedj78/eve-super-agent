"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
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
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"

import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B5 · Message parts: how a reply shows its work (US-1, US-8). The reasoning opens into its text; the tool calls of a
// run are one group of rows, each done, running or failed; the evidence the answer rests on is a list under it.
// Follows T2 (reasoning and tool rows as one trace) and T14 (the evidence list, which the person can edit). Ours: the
// evidence is a card in the reply on the web, each source with its kind and date, and removing one asks Eve to check
// the answer again; a failed tool row says what failed in words, not the tool's name.

export type ToolRow = {
  label: string
  detail?: string
  status: "done" | "running" | "error"
}
export type Evidence = {
  id: string
  title: string
  detail: string
  kind: "order" | "document" | "email"
}

export type MessageParts = {
  question: string
  reasoning: { seconds: number; text: string }
  tools: readonly ToolRow[]
  answer: readonly string[]
  evidence: readonly Evidence[]
}

const kindIcon: Record<Evidence["kind"], IconName> = {
  order: "receipt",
  document: "file-text",
  email: "mail",
}

export function MessagePartsView({
  parts,
  streaming,
  onRemoveEvidence,
}: {
  parts: MessageParts
  /** The reply is still being written: Eve thinks, a tool runs, no text or evidence yet. */
  streaming?: boolean
  onRemoveEvidence?: (id: string) => void
}) {
  const t = useTranslations("Screens.B5")
  // While the reply streams, the run has got as far as its third call, which is still running.
  const tools = streaming ? parts.tools.slice(0, 3) : parts.tools
  return (
    <ConversationColumn composer={<ComposerShape busy={streaming} />}>
      <UserMessage text={parts.question} />
      <AssistantMessage
        text={streaming ? undefined : parts.answer}
        before={
          <Trace>
            <TraceCollapsible defaultOpen={!streaming}>
              <TraceCollapsibleTrigger>
                <TraceLine status={streaming ? "running" : undefined}>
                  <TraceIcon>
                    <Icon name={streaming ? "loader-circle" : "sparkle"} />
                  </TraceIcon>
                  <TraceTitle>
                    {streaming ? t("thinking") : t("thought")}
                  </TraceTitle>
                  {!streaming && (
                    <TraceDescription>
                      {t("seconds", { count: parts.reasoning.seconds })}
                    </TraceDescription>
                  )}
                </TraceLine>
              </TraceCollapsibleTrigger>
              <TraceCollapsibleContent>
                {parts.reasoning.text}
              </TraceCollapsibleContent>
            </TraceCollapsible>
            <TraceCollapsible defaultOpen>
              <TraceCollapsibleTrigger>
                <TraceLine status={streaming ? "running" : undefined}>
                  <TraceIcon>
                    <Icon name="wrench" />
                  </TraceIcon>
                  <TraceTitle>{t("steps", { count: tools.length })}</TraceTitle>
                </TraceLine>
              </TraceCollapsibleTrigger>
              <TraceCollapsibleContent>
                <Trace>
                  {tools.map((tool, index) => {
                    const status =
                      streaming && index === tools.length - 1
                        ? "running"
                        : tool.status === "error"
                          ? "error"
                          : tool.status === "running"
                            ? "running"
                            : undefined
                    return (
                      <StepLine key={tool.label} status={status}>
                        {tool.label}
                        {tool.detail && (
                          <span className="text-muted-foreground">
                            {" "}
                            · {tool.detail}
                          </span>
                        )}
                      </StepLine>
                    )
                  })}
                </Trace>
              </TraceCollapsibleContent>
            </TraceCollapsible>
          </Trace>
        }
      >
        {!streaming && (
          <Card size="sm" aria-labelledby="b5-evidence">
            <CardHeader>
              <CardTitle id="b5-evidence" render={<h3 />}>
                {t("evidence")}
              </CardTitle>
              <CardDescription>{t("evidenceDescription")}</CardDescription>
              <CardAction>
                <Badge variant="secondary">
                  {t("sources", { count: parts.evidence.length })}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              <ItemGroup bleed aria-label={t("evidence")}>
                {parts.evidence.map((item, index) => (
                  <Item key={item.id} size="xs">
                    <ItemMedia variant="icon">
                      <Icon name={kindIcon[item.kind]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        <span className="text-muted-foreground tabular-nums">
                          {index + 1}
                        </span>
                        <span className="min-w-0 truncate">{item.title}</span>
                      </ItemTitle>
                      <ItemDescription>{item.detail}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("remove", { title: item.title })}
                        onClick={() => onRemoveEvidence?.(item.id)}
                      >
                        <Icon name="x" />
                      </Button>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </CardContent>
          </Card>
        )}
      </AssistantMessage>
    </ConversationColumn>
  )
}
