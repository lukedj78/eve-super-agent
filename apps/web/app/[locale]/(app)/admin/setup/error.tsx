"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SetupView } from "@/components/screens/settings/g5-setup"

export default function SetupError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const g5 = useTranslations("Screens.G5")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g5("title") }]}>
      <SetupView
        steps={[]}
        facts={{ workspace: "", region: "", admins: "", lastCheck: "" }}
        suggestion=""
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
