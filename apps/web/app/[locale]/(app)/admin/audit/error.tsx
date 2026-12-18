"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { AuditView } from "@/components/screens/admin/h5-audit"

export default function AuditError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h5 = useTranslations("Screens.H5")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h5("title") }]}>
      <AuditView events={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
