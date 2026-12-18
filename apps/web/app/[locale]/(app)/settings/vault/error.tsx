"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { VaultView } from "@/components/screens/settings/g9-vault"

const NOTHING = { logins: [], cards: [], addresses: [], contacts: [] }

export default function VaultError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Settings")
  const g9 = useTranslations("Screens.G9")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g9("title") }]}>
      <VaultView
        items={NOTHING}
        closesIn=""
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
