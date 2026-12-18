"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { HandoffView } from "@/components/screens/browser/d2-handoff"

export default function HandoffError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.D1")
  const d2 = useTranslations("Screens.D2")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("crumb") }, { label: d2("title") }]}>
      <HandoffView
        handoff={{
          task: d2("title"),
          need: "",
          device: "browser",
          location: "",
          steps: [],
        }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
