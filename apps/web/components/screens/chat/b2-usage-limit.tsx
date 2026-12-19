"use client"

import { useLocale, useTranslations } from "next-intl"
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
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Stat,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"

import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  UserMessage,
} from "./conversation"

// B2 · Usage limit reached (US-1): a chat that passed the product's usage limit pauses before its next model call, and
// eve asks the person whether to go on (its `budget` request). Follows the `sessionUsage` limit of T3, T7, T10, T12,
// T13, T15, T16, T19 and T20, which stop the run; ours asks instead, says what the chat has used so far, and keeps the
// answer in the conversation. Continue is the yellow, Stop is quiet.

/** What the chat has spent so far: new input and output tokens, and the cost when the provider reports one. */
export type ChatUsage = { input: number; output: number; costUsd?: number }

export type UsageLimitStage = "waiting" | "continued" | "stopped" | "ended"

export function UsageLimitCard({
  usage,
  stage = "waiting",
  onContinue,
  onStop,
}: {
  usage?: ChatUsage | undefined
  stage?: UsageLimitStage
  onContinue?: () => void
  onStop?: () => void
}) {
  const t = useTranslations("Screens.B2")
  const locale = useLocale()
  const compact = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  })
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
  })
  const waiting = stage === "waiting"
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>
          {waiting ? t("title") : t(`${stage}Title`)}
        </CardTitle>
        <CardDescription>
          {waiting ? t("description") : t(`${stage}Description`)}
        </CardDescription>
        <CardAction>
          {stage === "continued" ? (
            <Badge variant="success">{t("continued")}</Badge>
          ) : stage === "stopped" || stage === "ended" ? (
            <Badge variant="secondary">{t(stage)}</Badge>
          ) : (
            <Badge variant="warning">{t("paused")}</Badge>
          )}
        </CardAction>
      </CardHeader>
      {usage && (
        <CardContent>
          <StatGroup
            aria-label={t("usedLabel")}
            className="grid-cols-2 sm:grid-cols-3"
          >
            <Stat size="xs">
              <StatLabel>{t("input")}</StatLabel>
              <StatValue>
                {t("tokens", { count: compact.format(usage.input) })}
              </StatValue>
            </Stat>
            <Stat size="xs">
              <StatLabel>{t("output")}</StatLabel>
              <StatValue>
                {t("tokens", { count: compact.format(usage.output) })}
              </StatValue>
            </Stat>
            <Stat size="xs">
              <StatLabel>{t("cost")}</StatLabel>
              <StatValue>
                {usage.costUsd === undefined
                  ? t("notReported")
                  : money.format(usage.costUsd)}
              </StatValue>
            </Stat>
          </StatGroup>
        </CardContent>
      )}
      {waiting && (
        <CardFooter>
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={onStop} disabled={!onStop}>
              {t("stop")}
            </Button>
            <Button onClick={onContinue} disabled={!onContinue}>
              <Icon name="play" />
              {t("continue")}
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

/** The board: a long piece of work that reached the limit, the card under its last reply. */
export type UsageLimitAsk = {
  request: string
  reply: readonly string[]
  usage: ChatUsage
}

export function UsageLimitView({
  ask,
  stage = "waiting",
}: {
  ask: UsageLimitAsk
  stage?: UsageLimitStage
}) {
  return (
    <ConversationColumn composer={<ComposerShape busy={stage === "waiting"} />}>
      <UserMessage text={ask.request} />
      <AssistantMessage text={ask.reply}>
        <UsageLimitCard
          usage={stage === "waiting" ? ask.usage : undefined}
          stage={stage}
          onContinue={() => {}}
          onStop={() => {}}
        />
      </AssistantMessage>
    </ConversationColumn>
  )
}
