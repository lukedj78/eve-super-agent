"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { BrowserView } from "@/components/screens/settings/g8-browser"

export default function BrowserError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Settings")
  const g8 = useTranslations("Screens.G8")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g8("title") }]}>
      <BrowserView
        identities={[]}
        rules={{ askSignIn: true, limit: "", keep: "7" }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
