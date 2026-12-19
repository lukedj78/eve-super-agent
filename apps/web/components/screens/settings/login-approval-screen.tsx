"use client"

import { useEffect, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { answerLoginRequest } from "@/lib/approve/actions"
import type { LoginApprovalPage } from "@/lib/approve/data"

import { LoginApprovalView, type LoginApprovalState } from "./g7-login-approval"

/**
 * The sign-in approval (G7) with its answers. The time left counts down on the page; when it runs out the request
 * shows as expired without a reload. An answer that could not be saved shows the error card, whose Try again reloads.
 */
export function LoginApprovalScreen({
  token,
  request,
  state: loaded,
  expiresAt,
  chatHref,
}: LoginApprovalPage & { token: string }) {
  const t = useTranslations("Screens.G7")
  const router = useRouter()
  const [state, setState] = useState<LoginApprovalState>(loaded)
  const [now, setNow] = useState(() => Date.now())
  const [pending, setPending] = useState<"approve" | "deny">()
  const [failed, setFailed] = useState(false)
  const [, startTransition] = useTransition()
  useEffect(() => {
    if (state !== "waiting") return
    const timer = window.setInterval(() => setNow(Date.now()), 10_000)
    return () => window.clearInterval(timer)
  }, [state])
  const shown = state === "waiting" && now >= expiresAt ? "expired" : state
  const answer = (choice: "approve" | "deny") => {
    setPending(choice)
    startTransition(async () => {
      const next = await answerLoginRequest(
        token,
        choice === "approve" ? "approved" : "denied",
        t(choice === "approve" ? "approvedSay" : "deniedSay", {
          site: request.site,
        })
      ).catch(() => null)
      setPending(undefined)
      if (next) setState(next)
      else setFailed(true)
    })
  }
  return (
    <LoginApprovalView
      request={{
        ...request,
        expiresIn: t("minutes", {
          count: Math.max(1, Math.ceil((expiresAt - now) / 60_000)),
        }),
      }}
      state={shown}
      pending={pending}
      error={failed ? { message: t("failed") } : undefined}
      onApprove={() => answer("approve")}
      onDeny={() => answer("deny")}
      onBackToChat={() => router.push(chatHref)}
      onRetry={() => {
        setFailed(false)
        router.refresh()
      }}
    />
  )
}
