"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { WatchesView } from "@/components/screens/work/e10-watches"

export default function WatchesError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E10")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <WatchesView
        watches={[]}
        alerts={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
