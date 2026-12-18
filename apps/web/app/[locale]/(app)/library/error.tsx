"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { LibraryView } from "@/components/screens/memory/f7-library"

export default function LibraryError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f7 = useTranslations("Screens.F7")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f7("title") }]}
    >
      <LibraryView assets={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
