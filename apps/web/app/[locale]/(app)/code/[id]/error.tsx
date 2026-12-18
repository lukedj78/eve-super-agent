"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { CodeRunView } from "@/components/screens/workruns/e4-code-run"

export default function CodeRunError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E4")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <CodeRunView
        run={{
          title: t("title"),
          repo: "",
          branch: "",
          model: "",
          startedBy: "",
          started: "",
          status: "running",
          steps: [],
          files: [],
          checks: [],
        }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
