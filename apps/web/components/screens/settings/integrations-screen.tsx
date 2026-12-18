"use client"

import { useEffect, useState, useTransition } from "react"
import { useLocale, useTranslations } from "next-intl"

import {
  disconnectIntegration,
  testIntegration,
} from "@/lib/integrations/actions"

import {
  IntegrationsView,
  type Integration,
  type IntegrationNotice,
  type IntegrationTest,
} from "./g2-integrations"

/**
 * Integrations (G2) with their actions. Connect and Reconnect leave for the service's own page and come back with a
 * notice; a test shows on its row while it runs and says how it went under it; disconnecting asks first and says what
 * pauses with it.
 */
export function IntegrationsScreen({
  integrations,
  pausing,
  notice: arrived,
}: {
  integrations: Integration[]
  pausing: Partial<Record<string, number>>
  notice?: IntegrationNotice
}) {
  const t = useTranslations("Screens.G2")
  const locale = useLocale()
  const [notice, setNotice] = useState(arrived)
  const [test, setTest] = useState<IntegrationTest>()
  const [testing, setTesting] = useState<string>()
  const [closing, setClosing] = useState<string>()
  const [gone, setGone] = useState<string[]>([])
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  // The notice came in the address: keep it on screen, not in the address, so a reload does not repeat it.
  useEffect(() => {
    if (!arrived) return
    const url = new URL(window.location.href)
    for (const key of ["connected", "failed", "reason"])
      url.searchParams.delete(key)
    window.history.replaceState(window.history.state, "", url)
  }, [arrived])
  const shown = integrations.map((item) =>
    gone.includes(item.id)
      ? {
          id: item.id,
          service: item.service,
          group: item.group,
          readOnly: item.readOnly,
          configured: item.configured,
          status: "available" as const,
        }
      : item
  )
  const name = (id: string) =>
    t(
      `service.${integrations.find((item) => item.id === id)?.service ?? "gmail"}.name`
    )
  return (
    <IntegrationsView
      integrations={shown}
      test={test}
      testing={testing}
      notice={notice}
      failure={failure}
      disconnecting={
        closing ? { id: closing, pausing: pausing[closing] ?? 0 } : undefined
      }
      onConnect={(id) => {
        // A route handler that sends the browser on to the service's own page: a full load, not an app route.
        const start = new URL(
          `/api/integrations/${id}/start`,
          window.location.origin
        )
        start.searchParams.set("locale", locale)
        window.location.assign(start.href)
      }}
      onTest={(id) => {
        setFailure(null)
        setNotice(undefined)
        setTest(undefined)
        setTesting(id)
        startTransition(async () => {
          const result = await testIntegration(id)
          setTesting(undefined)
          if (!result.ok) return setFailure(result.error)
          setTest({
            id,
            outcome: result.outcome === "passed" ? "passed" : "failed",
            detail:
              result.outcome === "passed"
                ? t("testDetail.passed", {
                    account: result.account || name(id),
                  })
                : t(`testDetail.${result.outcome}`, { service: name(id) }),
          })
        })
      }}
      onDisconnect={(id) => setClosing(id)}
      onCancelDisconnect={() => setClosing(undefined)}
      onConfirmDisconnect={(id) => {
        setClosing(undefined)
        setFailure(null)
        setNotice(undefined)
        setTest(undefined)
        setGone((current) => [...current, id])
        startTransition(async () => {
          const result = await disconnectIntegration(id)
          if (!result.ok) {
            setGone((current) => current.filter((item) => item !== id))
            setFailure(result.error)
          }
        })
      }}
    />
  )
}
