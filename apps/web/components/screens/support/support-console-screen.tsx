"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { usePathname, useRouter } from "@/i18n/navigation"
import { resolveCase, sendReply, takeOver } from "@/lib/support/actions"
import type { SupportConsolePage } from "@/lib/support/data"

import { SupportConsoleView } from "./k1-support-console"
import { SupportOff } from "./support-off"

/**
 * The support console (K1) with its writes: a row opens its conversation (`?case=`), Resolved shows the resolved ones
 * (`?view=resolved`), the switch takes the conversation over or gives it back to Eve, the reply goes out word for word
 * and Resolve closes it. A refused change says why above the queue.
 */
export function SupportConsoleScreen(page: SupportConsolePage) {
  const t = useTranslations("Screens.K1")
  const router = useRouter()
  const pathname = usePathname()
  // A refusal belongs to the conversation it happened on: opening another one leaves it behind.
  const [refusal, setRefusal] = useState<{
    caseId?: string
    text: string
  } | null>(null)
  const [, startTransition] = useTransition()
  const open = page.off ? undefined : page.conversation?.caseId
  const failure = refusal && refusal.caseId === open ? refusal.text : null
  const setFailure = (text: string | null) =>
    setRefusal(text === null ? null : { caseId: open, text })
  if (page.off)
    return (
      <SupportConsoleView
        cases={[]}
        off={
          <SupportOff
            manager={page.manager}
            onOpenCapabilities={() => router.push("/admin/capabilities")}
          />
        }
      />
    )
  const go = (params: { case?: string; resolved?: boolean }) => {
    const search = new URLSearchParams()
    if (params.resolved) search.set("view", "resolved")
    if (params.case) search.set("case", params.case)
    const query = search.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }
  const refused = (error: string) =>
    setFailure(
      t.has(`errors.${error}`) ? t(`errors.${error}`) : t("errors.generic")
    )
  return (
    <SupportConsoleView
      cases={page.cases}
      conversation={page.conversation}
      takeover={page.takeover}
      resolved={page.resolved}
      failure={failure ?? undefined}
      onSelect={(id) => go({ case: id, resolved: page.resolved })}
      onShowResolved={() => go({ resolved: !page.resolved })}
      onTakeoverChange={(on) => {
        if (!open) return
        setFailure(null)
        startTransition(async () => {
          const result = await takeOver(open, on)
          if (!result.ok) refused(result.error)
          router.refresh()
        })
      }}
      onReply={async (text) => {
        if (!open) return false
        setFailure(null)
        const result = await sendReply(open, text)
        if (!result.ok) {
          refused(result.error)
          return false
        }
        router.refresh()
        return true
      }}
      onResolve={() => {
        if (!open) return
        setFailure(null)
        startTransition(async () => {
          const result = await resolveCase(open)
          if (!result.ok) refused(result.error)
          else go({})
          router.refresh()
        })
      }}
      onRetry={() => router.refresh()}
    />
  )
}
