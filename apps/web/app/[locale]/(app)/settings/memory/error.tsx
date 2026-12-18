"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { PersonalMemoryView } from "@/components/screens/memory/f1-personal-memory"

export default function MemoryError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Settings")
  const f1 = useTranslations("Screens.F1")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: f1("title") }]}>
      <PersonalMemoryView
        memories={[]}
        settings={{ save: true, askFirst: false }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
