"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { DataCatalogueView } from "@/components/screens/memory/f10-data-catalogue"

export default function DataCatalogueError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f10 = useTranslations("Screens.F10")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f10("title") }]}
    >
      <DataCatalogueView models={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
