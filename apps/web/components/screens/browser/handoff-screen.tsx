"use client"

import { useTransition } from "react"
import { useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { moveScreen, stopEve } from "@/lib/browser-session/actions"
import type { HandoffPage } from "@/lib/browser-session/data"

import { HandoffView } from "./d2-handoff"

/**
 * A handoff (D2) with its steps: take over, hand back (Eve works again), or cancel the task; an expired link sends
 * the person back to the chat.
 */
export function HandoffScreen({
  token,
  sessionId,
  handoff,
  stage,
  expired,
}: HandoffPage & { token: string }) {
  const t = useTranslations("Screens.D2")
  const router = useRouter()
  const [, startTransition] = useTransition()
  const move = (to: "in-control" | "handed-back") =>
    startTransition(async () => {
      await moveScreen(
        token,
        to,
        to === "handed-back" ? t("handBackSay") : undefined
      )
      router.refresh()
    })
  return (
    <HandoffView
      handoff={handoff}
      stage={stage}
      expired={expired}
      onTakeOver={() => move("in-control")}
      onHandBack={() => move("handed-back")}
      onCancel={() =>
        startTransition(async () => {
          await stopEve(sessionId)
          router.push(`/browser/${sessionId}`)
        })
      }
      onOpenChat={() =>
        router.push(expired ? "/chat" : `/browser/${sessionId}`)
      }
    />
  )
}
