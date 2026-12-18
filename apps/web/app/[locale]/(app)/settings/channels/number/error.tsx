"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { AgentNumberView } from "@/components/screens/settings/g6-agent-number"

export default function AgentNumberError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Settings")
  const g6 = useTranslations("Screens.G6")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g6("title") }]}>
      <AgentNumberView error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
