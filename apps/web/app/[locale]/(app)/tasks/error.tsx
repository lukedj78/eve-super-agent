"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { TasksView } from "@/components/screens/work/e1-tasks"

export default function TasksError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E1")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <TasksView tasks={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
