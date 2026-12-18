"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { WikiIndexView } from "@/components/screens/knowledge/n7-wiki"

export default function WikiError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.knowledge")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("wiki") }]}>
      <WikiIndexView pages={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
