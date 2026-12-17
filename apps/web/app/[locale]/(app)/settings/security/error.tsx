"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SecurityView } from "@/components/screens/settings/a10-security"

export default function SecurityError({ retry }: { retry: () => void }) {
  const t = useTranslations("Settings")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("security.title") }]}>
      <SecurityView error onRetry={retry} />
    </AppPage>
  )
}
