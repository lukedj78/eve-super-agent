"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { RepoMemoryView } from "@/components/screens/memory/f9-repo-memory"

export default function RepoMemoryError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f9 = useTranslations("Screens.F9")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f9("title") }]}
    >
      <RepoMemoryView
        repos={[]}
        repoId=""
        notes={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
