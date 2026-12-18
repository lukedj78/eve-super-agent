"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { ProvidersView } from "@/components/screens/admin/h3-providers"

export default function ProvidersError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h3 = useTranslations("Screens.H3")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h3("title") }]}>
      <ProvidersView
        providers={[]}
        routing={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
