"use client"

import { useEffect, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { saveAgentNumberChannels } from "@/lib/agent-number/actions"
import type { AgentNumberPage } from "@/lib/agent-number/data"

import { AgentNumberView } from "./g6-agent-number"

/**
 * The agent number (G6) with its actions: Open Messages and the contact card leave the page for the phone's own apps,
 * the switches save at once (and go back if the save fails), and the states without a number check again on demand.
 */
export function AgentNumberScreen({
  state,
  agent,
  dial,
  admin,
  admins,
}: AgentNumberPage) {
  const t = useTranslations("Screens.G6")
  const router = useRouter()
  const [channels, setChannels] = useState(
    agent ? { texts: agent.texts, calls: agent.calls } : undefined
  )
  const [copied, setCopied] = useState(false)
  const [, startTransition] = useTransition()
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])
  return (
    <AgentNumberView
      state={state}
      agent={agent && channels ? { ...agent, ...channels } : agent}
      admin={admin}
      copied={copied}
      onOpenMessages={() => {
        if (dial) window.location.assign(`sms:${dial}`)
      }}
      onCopy={() => {
        if (!dial) return
        navigator.clipboard
          ?.writeText(dial)
          .then(() => setCopied(true))
          .catch(() => {})
      }}
      onDownloadCard={() => {
        window.location.assign(
          new URL("/api/agent-number/card", window.location.origin).href
        )
      }}
      onChannelsChange={(next) => {
        const before = channels
        setChannels(next)
        startTransition(async () => {
          const result = await saveAgentNumberChannels(next).catch(() => ({
            ok: false,
          }))
          if (!result.ok) setChannels(before)
        })
      }}
      onChangePhone={() => router.push("/settings/context")}
      onTryAgain={() => router.refresh()}
      onAskAdmin={() => {
        const query = new URLSearchParams({
          subject: t("askAdminSubject"),
          body: t("askAdminBody"),
        })
          .toString()
          .replace(/\+/g, "%20")
        window.location.assign(`mailto:${admins.join(",")}?${query}`)
      }}
      onRetry={() => router.refresh()}
    />
  )
}
