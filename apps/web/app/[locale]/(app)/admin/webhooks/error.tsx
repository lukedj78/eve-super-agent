"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { WebhooksView } from "@/components/screens/admin/h9-webhooks"

export default function WebhooksError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h9 = useTranslations("Screens.H9")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h9("title") }]}>
      <WebhooksView
        webhooks={[]}
        deliveries={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
