"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { AppearanceView } from "@/components/screens/settings/g4-appearance"

export default function AppearanceError({ retry }: { retry: () => void }) {
  const t = useTranslations("Settings")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("appearance.title") }]}>
      <AppearanceView error onRetry={retry} />
    </AppPage>
  )
}
