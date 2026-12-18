"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { AskView } from "@/components/screens/knowledge/n6-ask"

export default function AskError({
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
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: t("ask") },
      ]}
    >
      <AskView error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
