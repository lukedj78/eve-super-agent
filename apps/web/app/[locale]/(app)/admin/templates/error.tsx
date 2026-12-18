"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { TemplatesView } from "@/components/screens/admin/h13-templates"

export default function TemplatesError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h13 = useTranslations("Screens.H13")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h13("title") }]}>
      <TemplatesView error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
