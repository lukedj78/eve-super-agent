"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { DocumentView } from "@/components/screens/knowledge/n3-document"

export default function DocumentError({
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
      ]}
    >
      <DocumentView document={null} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
