"use client"

import { useTranslations } from "next-intl"
import { useEffect, useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"
import { computeStatistics } from "@/lib/service/actions"

import {
  ServiceStatusView,
  type ServiceCheck,
  type ServiceStatus,
  type StatsResult,
} from "./e12-service-status"

const TRY_TIMEOUT_MS = 10_000

/**
 * The service page (E12) with its try: the numbers go to the service, which answers within ten seconds or the page says
 * it did not. While the service is starting the page reads it again every ten seconds.
 */
export function ServiceScreen({
  status,
  checks,
  waking,
}: {
  status: ServiceStatus
  checks: ServiceCheck[]
  waking: boolean
}) {
  const t = useTranslations("Screens.E12")
  const router = useRouter()
  const [values, setValues] = useState("")
  const [result, setResult] = useState<StatsResult>()
  const [tryFailed, setTryFailed] = useState(false)
  const [tryError, setTryError] = useState<string>()
  const [computing, startCompute] = useTransition()
  useEffect(() => {
    if (!waking) return
    const timer = setTimeout(() => router.refresh(), 10_000)
    return () => clearTimeout(timer)
  }, [waking, router])
  return (
    <ServiceStatusView
      status={status}
      checks={checks}
      waking={waking}
      values={values}
      result={result}
      computing={computing}
      tryFailed={tryFailed}
      tryError={tryError}
      onOpenDocs={() => router.push("/api-docs")}
      onCompute={(next) =>
        startCompute(async () => {
          setValues(next)
          setTryFailed(false)
          setTryError(undefined)
          const answer = await Promise.race([
            computeStatistics(next).catch(() => null),
            new Promise<null>((done) =>
              setTimeout(() => done(null), TRY_TIMEOUT_MS)
            ),
          ])
          if (!answer) return setTryFailed(true)
          if (!answer.ok) return setTryError(t(`errors.${answer.error}`))
          setResult(answer.result)
          router.refresh()
        })
      }
    />
  )
}
