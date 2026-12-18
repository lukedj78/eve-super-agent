"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SourcesView } from "@/components/screens/memory/f6-sources"

export default function SourcesError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f6 = useTranslations("Screens.F6")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f6("title") }]}
    >
      <SourcesView sources={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
