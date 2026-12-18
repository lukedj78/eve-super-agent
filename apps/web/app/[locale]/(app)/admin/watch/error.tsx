"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { WatchView } from "@/components/screens/admin/h10-watch"

const NO_RUNBOOK = {
  onAlert: "investigate",
  collect: [],
  quietFrom: "22:00",
  quietTo: "07:00",
  closeOnResolve: true,
} as const

export default function WatchError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h10 = useTranslations("Screens.H10")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h10("title") }]}>
      <WatchView
        channels={[]}
        runbook={NO_RUNBOOK}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
