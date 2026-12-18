"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { KnowledgeSettingsView } from "@/components/screens/knowledge/n9-settings"

export default function KnowledgeSettingsError({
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
        { label: t("settings") },
      ]}
    >
      <KnowledgeSettingsView
        settings={null}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
