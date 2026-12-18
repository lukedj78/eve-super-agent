"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SkillsView } from "@/components/screens/memory/f4-skills"

export default function SkillsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f4 = useTranslations("Screens.F4")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f4("title") }]}
    >
      <SkillsView skills={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
