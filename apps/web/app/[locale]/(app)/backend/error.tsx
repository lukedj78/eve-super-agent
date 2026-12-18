"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { ServiceStatusView } from "@/components/screens/work/e12-service-status"

export default function ServiceError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E12")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ServiceStatusView checks={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
