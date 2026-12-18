"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { IntegrationsView } from "@/components/screens/settings/g2-integrations"

export default function IntegrationsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Settings")
  const g2 = useTranslations("Screens.G2")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g2("title") }]}>
      <IntegrationsView integrations={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
