"use client"

import { useTranslations } from "next-intl"

import { PageFrame } from "@/components/screens/page-frame"
import { AppearanceView } from "@/components/screens/settings/g4-appearance"

export default function AppearanceError({ retry }: { retry: () => void }) {
  const t = useTranslations("Settings")
  return (
    <PageFrame crumbs={[t("area"), t("appearance.title")]}>
      <AppearanceView error onRetry={retry} />
    </PageFrame>
  )
}
