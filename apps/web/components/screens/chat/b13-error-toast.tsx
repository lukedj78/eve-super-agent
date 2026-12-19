"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  createToaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@eve-super-agent/ui/components/toast"
import { Trace } from "@eve-super-agent/ui/components/trace"

import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B13 · Error toast (US-1): an action in the chat failed but the conversation is fine, so the failure is a toast, not
// a page error (DESIGN.md, «Messaggi di errore»): what happened, that nothing was lost, and Try again. Follows T2 (the
// chat's toaster). Ours: the words say what to do instead of naming the agent or a status code; the toast stays until
// it is answered or closed, sits at the top end so it never covers the composer, and an offline browser gets its own
// warning that messages wait to be sent.

export type FailedTurn = { request: string; partial: readonly string[] }

export function ErrorToastView({
  turn,
  kind = "failed",
  onRetry,
}: {
  turn: FailedTurn
  /** `failed`: the reply broke off; `offline`: the browser lost the network. */
  kind?: "failed" | "offline"
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.B13")
  return (
    <>
      <ConversationColumn
        composer={
          <ComposerShape value={kind === "offline" ? t("queued") : undefined} />
        }
      >
        <UserMessage text={turn.request} />
        <AssistantMessage
          text={turn.partial}
          before={
            <Trace>
              <StepLine>{t("read")}</StepLine>
              <StepLine status="error">
                {kind === "offline" ? t("offlineStep") : t("stopped")}
              </StepLine>
            </Trace>
          }
        />
      </ConversationColumn>
      <TurnToast kind={kind} onRetry={onRetry} />
    </>
  )
}

/**
 * The toast itself, as the chat shows it at the top end while a reply has failed or the browser is offline: it stays
 * until it is answered or closed, and goes by itself once the cause is gone (`kind` null).
 */
export function TurnToast({
  kind,
  onRetry,
}: {
  kind: "failed" | "offline" | null
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.B13")
  const [toaster] = useState(() =>
    createToaster<ReactNode>({ duration: Infinity })
  )
  // The retry is read when the person presses Try again, not as a reason to show the toast again: the chat hands a new
  // function on most renders, and a toast tied to it was dismissed and shown anew each time (several stacked while one
  // was leaving).
  const retry = useRef(onRetry)
  useEffect(() => {
    retry.current = onRetry
  }, [onRetry])
  useEffect(() => {
    if (!kind) return
    const id =
      kind === "offline"
        ? toaster.warning({
            title: t("offlineTitle"),
            description: t("offlineDescription"),
          })
        : toaster.error({
            title: t("title"),
            description: t("description"),
            action: {
              label: t("tryAgain"),
              onAction: () => retry.current?.(),
            },
          })
    return () => toaster.dismiss(id)
  }, [toaster, kind, t])
  return (
    <ToastRegion
      toaster={toaster}
      side="top"
      align="end"
      aria-label={t("region")}
    >
      {(item) => (
        <Toast>
          <span className="col-start-1 me-3 mt-0.5 flex">
            <Icon
              name={item.type === "warning" ? "wifi-off" : "circle-alert"}
            />
          </span>
          <div className="col-start-2 grid min-w-0 gap-1">
            <ToastTitle />
            <ToastDescription />
            {item.action && (
              <div className="mt-2 flex">
                <ToastAction />
              </div>
            )}
          </div>
          <ToastClose
            aria-label={t("close")}
            className="col-start-3 ms-3 -me-1 -mt-1"
          />
        </Toast>
      )}
    </ToastRegion>
  )
}
