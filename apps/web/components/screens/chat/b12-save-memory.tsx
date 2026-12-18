"use client"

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
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Typeset } from "@eve-super-agent/ui/components/typography"

import type { ScreenError } from "../parts"
import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  UserMessage,
} from "./conversation"

// B12 · Save-memory approve or skip card (US-4): Eve noticed something worth remembering about the person and asks
// before it keeps it. Follows T6 (in vercel/eve's copy the memory is approved inside the profile page). Ours: the ask
// comes in the chat where the fact was said, quoting exactly what will be kept and where (personal memory, used in
// every chat); Save is the yellow, Skip is quiet; once saved the card says so and leads to Memory, where it can be
// changed, and Undo stays at hand. Saving can fail: the card says so and keeps Try again.

export type MemoryAsk = {
  request: string
  reply: readonly string[]
  memory: string
}

export type MemoryStage = "waiting" | "saved" | "skipped"

const noop = () => {}

export function SaveMemoryView({
  ask,
  stage = "waiting",
  error,
  onSave,
  onSkip,
  onUndo,
  onOpenMemory,
}: {
  ask: MemoryAsk
  stage?: MemoryStage
  error?: ScreenError
  onSave?: () => void
  onSkip?: () => void
  onUndo?: () => void
  onOpenMemory?: () => void
}) {
  return (
    <ConversationColumn composer={<ComposerShape busy={stage === "waiting"} />}>
      <UserMessage text={ask.request} />
      <AssistantMessage text={ask.reply}>
        <SaveMemoryCard
          memory={ask.memory}
          stage={stage}
          error={error}
          onSave={onSave ?? noop}
          onSkip={onSkip}
          onUndo={onUndo ?? noop}
          onOpenMemory={onOpenMemory ?? noop}
        />
      </AssistantMessage>
    </ConversationColumn>
  )
}

/**
 * The card itself, as the chat draws it under the reply: the fact quoted as it will be kept, Save and Skip while it
 * waits, then what happened. Undo, Open memory and Save anyway show only where the chat can do them.
 */
export function SaveMemoryCard({
  memory,
  stage = "waiting",
  error,
  onSave,
  onSkip,
  onUndo,
  onOpenMemory,
}: {
  memory: string
  stage?: MemoryStage
  error?: ScreenError
  onSave?: () => void
  onSkip?: () => void
  onUndo?: () => void
  onOpenMemory?: () => void
}) {
  const t = useTranslations("Screens.B12")
  const waiting = stage === "waiting"
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>
          {stage === "saved"
            ? t("savedTitle")
            : stage === "skipped"
              ? t("skippedTitle")
              : t("title")}
        </CardTitle>
        <CardDescription>
          {stage === "saved"
            ? t("savedDescription")
            : stage === "skipped"
              ? t("skippedDescription")
              : t("description")}
        </CardDescription>
        <CardAction>
          {error ? (
            <Badge variant="destructive">{t("failed")}</Badge>
          ) : stage === "saved" ? (
            <Badge variant="success">{t("saved")}</Badge>
          ) : stage === "skipped" ? (
            <Badge variant="secondary">{t("skipped")}</Badge>
          ) : (
            <Badge variant="warning">{t("waiting")}</Badge>
          )}
        </CardAction>
      </CardHeader>
      {stage !== "skipped" && (
        <CardContent>
          <div className="grid gap-3">
            <Typeset preset="chat">
              <blockquote>{memory}</blockquote>
            </Typeset>
            {error && (
              <Alert variant="destructive" inset live>
                <Icon name="circle-alert" />
                <AlertTitle>{t("errorTitle")}</AlertTitle>
                <AlertDescription>
                  {error.message ?? t("errorDescription")}
                </AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
      )}
      {(waiting ||
        (stage === "saved" && (onUndo || onOpenMemory)) ||
        (stage === "skipped" && onSave)) && (
        <CardFooter>
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            {waiting ? (
              <>
                <Button variant="ghost" onClick={onSkip}>
                  {t("skip")}
                </Button>
                <Button onClick={onSave}>
                  <Icon name={error ? "refresh-cw" : "bookmark"} />
                  {error ? t("tryAgain") : t("save")}
                </Button>
              </>
            ) : stage === "saved" ? (
              <>
                {onUndo && (
                  <Button variant="ghost" onClick={onUndo}>
                    <Icon name="undo" />
                    {t("undo")}
                  </Button>
                )}
                {onOpenMemory && (
                  <Button variant="outline" onClick={onOpenMemory}>
                    {t("openMemory")}
                    <Icon name="arrow-right" />
                  </Button>
                )}
              </>
            ) : (
              <Button variant="ghost" onClick={onSave}>
                <Icon name="bookmark" />
                {t("saveAnyway")}
              </Button>
            )}
          </div>
        </CardFooter>
      )}
    </Card>
  )
}
