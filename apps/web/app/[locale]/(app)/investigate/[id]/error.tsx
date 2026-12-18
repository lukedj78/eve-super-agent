"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { InvestigationView } from "@/components/screens/workruns/e6-investigation"

export default function InvestigationError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E6")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <InvestigationView
        investigation={{
          question: t("title"),
          askedBy: "",
          place: "",
          asked: "",
          status: "running",
          evidence: [],
          steps: [],
        }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
