"use client"

import { useState, useTransition } from "react"
import { useFormatter, useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { saveSupport, testTickets } from "@/lib/support/actions"
import type { SupportSettingsPage } from "@/lib/support/data"

import {
  SupportSettingsView,
  type SupportChannel,
  type SupportPolicy,
  type TicketSystem,
} from "./k3-support-settings"

/**
 * The support settings (K3) as a form: the rules, channels and ticket system change on the page and Save keeps them
 * all at once. Test now tries the ticket system as the form holds it; a test result belongs to the system and address it
 * tried, so changing either clears it.
 */
export function SupportSettingsScreen(page: SupportSettingsPage) {
  const t = useTranslations("Screens.K3")
  const router = useRouter()
  const format = useFormatter()
  const [policy, setPolicy] = useState<SupportPolicy>(page.policy)
  const [channels, setChannels] = useState<SupportChannel[]>(page.channels)
  const [tickets, setTickets] = useState<TicketSystem>(page.tickets)
  const [saved, setSaved] = useState(false)
  const [testing, setTesting] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const edited = () => {
    setSaved(false)
    setFailure(null)
  }
  const refused = (error: string) =>
    setFailure(
      t.has(`errors.${error}`) ? t(`errors.${error}`) : t("errors.generic")
    )
  return (
    <SupportSettingsView
      policy={policy}
      helpFolders={page.helpFolders}
      channels={channels}
      tickets={tickets}
      saved={saved}
      failure={failure ?? undefined}
      testing={testing}
      onPolicyChange={(next) => {
        edited()
        setPolicy(next)
      }}
      onChannelChange={(id, on) => {
        edited()
        setChannels((all) => all.map((c) => (c.id === id ? { ...c, on } : c)))
      }}
      onTicketsChange={(next) => {
        edited()
        setTickets({ system: next.system, target: next.target })
      }}
      onTest={() => {
        setFailure(null)
        setTesting(true)
        startTransition(async () => {
          const result = await testTickets(tickets.system, tickets.target ?? "")
          setTesting(false)
          if (!result.ok) return refused(result.error)
          setTickets((now) => ({
            ...now,
            test: result.test,
            testedAt: format.dateTime(new Date(result.testedAt), {
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }),
          }))
        })
      }}
      onSave={() => {
        edited()
        startTransition(async () => {
          const { helpFolder, ...rules } = policy
          const result = await saveSupport({
            ...rules,
            helpFolderId: helpFolder === "none" ? "" : helpFolder,
            channels: Object.fromEntries(channels.map((c) => [c.id, c.on])),
            ticketSystem: tickets.system,
            ticketTarget: tickets.target ?? "",
          })
          if (!result.ok) return refused(result.error)
          setSaved(true)
          router.refresh()
        })
      }}
      onRetry={() => router.refresh()}
    />
  )
}
