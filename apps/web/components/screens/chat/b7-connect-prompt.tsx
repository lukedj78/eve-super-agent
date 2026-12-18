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
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Trace } from "@eve-super-agent/ui/components/trace"

import type { ScreenError } from "../parts"
import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B7 · Connection authorization prompt (US-3): a tool needs an account the person has not connected, so the turn
// stops and asks, in the conversation, to connect it or go on without it. Follows T2, T3, T4, T6 and T14 (an OAuth
// sign-in card with Connect). Ours: the card says what Eve will be able to do and what it will not, Skip lets the
// turn go on without the app, a sign-in in progress keeps the card with a pending Connect, and a cancelled or failed
// sign-in says so with Try again.

export type ConnectRequest = {
  request: string
  app: string
  reason: string
  can: readonly string[]
  cannot: readonly string[]
}

export type ConnectStage = "waiting" | "connecting" | "connected"

const noop = () => {}

export function ConnectPromptView({
  prompt,
  stage = "waiting",
  error,
  onConnect,
  onSkip,
}: {
  prompt: ConnectRequest
  stage?: ConnectStage
  /** The sign-in was cancelled or failed. */
  error?: ScreenError
  onConnect?: () => void
  onSkip?: () => void
}) {
  const t = useTranslations("Screens.B7")
  const open = stage !== "connected"
  return (
    <ConversationColumn composer={<ComposerShape busy={open} />}>
      <UserMessage text={prompt.request} />
      <AssistantMessage
        before={
          <Trace>
            <StepLine status={open ? "running" : undefined}>
              {open
                ? t("waitingStep", { app: prompt.app })
                : t("connectedStep", { app: prompt.app })}
            </StepLine>
          </Trace>
        }
      >
        <ConnectCard
          prompt={prompt}
          stage={stage}
          error={error}
          onConnect={onConnect}
          onSkip={onSkip ?? noop}
        />
      </AssistantMessage>
    </ConversationColumn>
  )
}

/**
 * The card itself, as the chat draws it under the turn: what Eve will and will not be able to do with the app, Skip
 * and Connect while it waits, then connected. Skip shows only where the turn can go on without the app.
 */
export function ConnectCard({
  prompt,
  stage = "waiting",
  error,
  onConnect,
  onSkip,
}: {
  prompt: Pick<ConnectRequest, "app" | "reason" | "can" | "cannot">
  stage?: ConnectStage
  error?: ScreenError
  onConnect?: () => void
  onSkip?: () => void
}) {
  const t = useTranslations("Screens.B7")
  const open = stage !== "connected"
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{t("title", { app: prompt.app })}</CardTitle>
        <CardDescription>{prompt.reason}</CardDescription>
        <CardAction>
          {error ? (
            <Badge variant="destructive">{t("failed")}</Badge>
          ) : stage === "connected" ? (
            <Badge variant="success">{t("connected")}</Badge>
          ) : (
            <Badge variant="warning">{t("waiting")}</Badge>
          )}
        </CardAction>
      </CardHeader>
      <CardContent>
        {stage === "connected" ? (
          <Alert variant="success" appearance="soft" inset>
            <Icon name="circle-check" />
            <AlertTitle>{t("connectedTitle", { app: prompt.app })}</AlertTitle>
            <AlertDescription>{t("connectedDescription")}</AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-3">
            {error && (
              <Alert variant="destructive" inset live>
                <Icon name="circle-alert" />
                <AlertTitle>{t("errorTitle")}</AlertTitle>
                <AlertDescription>
                  {error.message ?? t("errorDescription")}
                </AlertDescription>
              </Alert>
            )}
            <ItemGroup aria-label={t("access")}>
              {prompt.can.map((line) => (
                <Item key={line} size="2xs" variant="bare">
                  <ItemMedia tone="success">
                    <Icon name="check" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle size="sm">{line}</ItemTitle>
                  </ItemContent>
                </Item>
              ))}
              {prompt.cannot.map((line) => (
                <Item key={line} size="2xs" variant="bare">
                  <ItemMedia>
                    <Icon name="ban" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle size="sm">{line}</ItemTitle>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </div>
        )}
      </CardContent>
      {open && (
        <CardFooter>
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            {onSkip && (
              <Button
                variant="ghost"
                onClick={onSkip}
                disabled={stage === "connecting"}
              >
                {t("skip")}
              </Button>
            )}
            <Button pending={stage === "connecting"} onClick={onConnect}>
              <Icon name={error ? "refresh-cw" : "plug-zap"} />
              {error ? t("tryAgain") : t("connect", { app: prompt.app })}
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  )
}
