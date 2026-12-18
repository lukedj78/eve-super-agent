"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { TeamMemoryView } from "@/components/screens/memory/f2-team-memory"

export default function TeamMemoryError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Settings")
  const f2 = useTranslations("Screens.F2")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: f2("title") }]}>
      <TeamMemoryView memories={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
