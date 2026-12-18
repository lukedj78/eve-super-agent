"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { RunsView } from "@/components/screens/work/e13-runs"

export default function RunsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E13")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <RunsView runs={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
