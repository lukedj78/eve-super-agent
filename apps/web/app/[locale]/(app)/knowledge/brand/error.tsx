"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { BrandContextView } from "@/components/screens/memory/f8-brand-context"

export default function BrandError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f8 = useTranslations("Screens.F8")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f8("title") }]}
    >
      <BrandContextView error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
