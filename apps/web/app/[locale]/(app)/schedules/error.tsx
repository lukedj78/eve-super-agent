"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SchedulesView } from "@/components/screens/memory/f5-schedules"

export default function SchedulesError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f5 = useTranslations("Screens.F5")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f5("title") }]}
    >
      <SchedulesView schedules={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
