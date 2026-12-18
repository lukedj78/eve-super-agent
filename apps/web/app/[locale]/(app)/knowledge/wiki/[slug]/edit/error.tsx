"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { WikiEditorView } from "@/components/screens/knowledge/n8-editor"

export default function EditPageError({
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
        { label: t("wiki"), href: "/knowledge/wiki" },
      ]}
    >
      <WikiEditorView page={null} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
