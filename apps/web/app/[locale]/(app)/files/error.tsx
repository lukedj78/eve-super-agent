"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { FilesView } from "@/components/screens/work/e3-files"

export default function FilesError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E3")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <FilesView
        files={[]}
        snapshot={{ takenAt: "", files: 0, size: "", unsaved: 0 }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
