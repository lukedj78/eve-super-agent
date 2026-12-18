"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { FactoryRunView } from "@/components/screens/workruns/e5-factory-run"

export default function FactoryRunError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E15")
  const run = useTranslations("Screens.E5")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("area") }, { label: t("title"), href: "/factory" }]}
    >
      <FactoryRunView
        run={{
          number: 0,
          title: run("title"),
          source: "",
          started: "",
          status: "running",
          stations: [],
          current: { station: "classifier", steps: [] },
        }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
