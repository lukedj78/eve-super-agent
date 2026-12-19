"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SupportSettingsView } from "@/components/screens/support/k3-support-settings"

export default function SupportSettingsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const k3 = useTranslations("Screens.K3")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: k3("title") }]}>
      <SupportSettingsView
        policy={{
          refundDays: "",
          refundLimit: "",
          currency: "",
          cancelBeforeShipping: false,
          returns: false,
          addressAfterShipping: false,
          overLimit: "escalate",
          helpFolder: "none",
        }}
        channels={[]}
        tickets={{ system: "built-in" }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
