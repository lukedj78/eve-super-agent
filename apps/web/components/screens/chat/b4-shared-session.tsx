"use client"

import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@eve-super-agent/ui/components/marker"
import { Trace } from "@eve-super-agent/ui/components/trace"

import { ScreenEmpty, ScreenErrorAlert, type ScreenError } from "../parts"
import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  ConversationSkeleton,
  StepLine,
  UserMessage,
} from "./conversation"

// B4 · Shared link that resumes the session (/s/[id]). Someone in the workspace opens a link to a session and lands
// in it, as it stands, able to carry on: the same conversation, the same composer. Follows T3, T16 and T22
// (`app/s/[sessionId]`: the link reopens the session, it is not a copy). Ours: a note at the top says whose session
// it is and that replies go on in it; a reply still running is caught up before the composer opens; a link that no
// longer leads anywhere gets an empty state with a way on, not a technical error.

export type SessionTurn =
  | { role: "user"; text: string }
  | { role: "assistant"; text: readonly string[]; steps?: readonly string[] }

export type SharedSession = {
  title: string
  owner: string
  started: string
  turns: readonly SessionTurn[]
}

export function SharedSessionView({
  session,
  catchingUp,
  expired,
  privateOf,
  error,
  onRetry,
  onNewChat,
}: {
  session: SharedSession
  /** A reply was still running when the link was opened: it is followed live, the composer waits. */
  catchingUp?: boolean
  /** The session was ended or removed: the link leads nowhere. */
  expired?: boolean
  /** The session is a colleague's and stays theirs: only they can go on in it (eve gives a session to whoever started it). */
  privateOf?: string
  error?: ScreenError
  onRetry?: () => void
  onNewChat?: () => void
}) {
  const t = useTranslations("Screens.B4")
  if (privateOf) {
    return (
      <div className="mx-auto grid h-full w-full max-w-3xl place-items-center px-4 md:px-6">
        <ScreenEmpty
          icon="lock"
          title={t("privateTitle", { owner: privateOf })}
          description={t("privateDescription", { owner: privateOf })}
          action={
            <Button onClick={onNewChat}>
              <Icon name="plus" />
              {t("newChat")}
            </Button>
          }
        />
      </div>
    )
  }
  if (expired) {
    return (
      <div className="mx-auto grid h-full w-full max-w-3xl place-items-center px-4 md:px-6">
        <ScreenEmpty
          icon="unlink"
          title={t("expiredTitle")}
          description={t("expiredDescription")}
          action={
            <Button onClick={onNewChat}>
              <Icon name="plus" />
              {t("newChat")}
            </Button>
          }
        />
      </div>
    )
  }
  return (
    <ConversationColumn
      composer={
        <div className="grid gap-3">
          {error && (
            <ScreenErrorAlert
              error={error}
              title={t("errorTitle")}
              onRetry={onRetry}
            />
          )}
          <ComposerShape
            disabled={catchingUp || Boolean(error)}
            placeholder={catchingUp ? t("catchingUpPlaceholder") : undefined}
          />
        </div>
      }
    >
      <Marker variant="separator">
        <MarkerContent>
          {t("resumed", { owner: session.owner, started: session.started })}
        </MarkerContent>
      </Marker>
      {session.turns.map((turn, index) =>
        turn.role === "user" ? (
          <UserMessage key={index} text={turn.text} />
        ) : (
          <AssistantMessage
            key={index}
            text={turn.text}
            before={
              turn.steps && (
                <Trace>
                  {turn.steps.map((step) => (
                    <StepLine key={step}>{step}</StepLine>
                  ))}
                </Trace>
              )
            }
          />
        )
      )}
      {catchingUp ? (
        <Marker>
          <MarkerIcon>
            <Icon name="loader-circle" />
          </MarkerIcon>
          <MarkerContent>
            <span className="c-shimmer">{t("catchingUp")}</span>
          </MarkerContent>
        </Marker>
      ) : (
        <Marker>
          <MarkerIcon>
            <Icon name="link" />
          </MarkerIcon>
          <MarkerContent>{t("continueHere")}</MarkerContent>
        </Marker>
      )}
    </ConversationColumn>
  )
}

/** The session while it opens: the conversation's bubbles and the composer's frame. */
export function SharedSessionSkeleton() {
  return <ConversationSkeleton />
}
