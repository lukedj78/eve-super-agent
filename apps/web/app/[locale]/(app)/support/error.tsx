"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SupportConsoleView } from "@/components/screens/support/k1-support-console"

export default function SupportError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const k1 = useTranslations("Screens.K1")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("groups.work") }, { label: k1("title") }]}>
      <SupportConsoleView cases={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
