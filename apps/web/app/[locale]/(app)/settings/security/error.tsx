"use client"

import { useTranslations } from "next-intl"

import { PageFrame } from "@/components/screens/page-frame"
import { SecurityView } from "@/components/screens/settings/a10-security"

export default function SecurityError({ retry }: { retry: () => void }) {
  const t = useTranslations("Settings")
  return (
    <PageFrame crumbs={[t("area"), t("security.title")]}>
      <SecurityView error onRetry={retry} />
    </PageFrame>
  )
}
