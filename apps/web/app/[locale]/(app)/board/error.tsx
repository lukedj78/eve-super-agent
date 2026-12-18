"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { BoardView } from "@/components/screens/work/e16-board"

export default function BoardError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E16")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <BoardView
        threads={[]}
        messages={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
