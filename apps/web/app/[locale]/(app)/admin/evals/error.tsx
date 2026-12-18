"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { EvalsView } from "@/components/screens/admin/h11-evals"

export default function EvalsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h11 = useTranslations("Screens.H11")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h11("title") }]}>
      <EvalsView results={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
