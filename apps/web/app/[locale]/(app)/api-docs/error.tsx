"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { ApiDocsView } from "@/components/screens/work/e2-api-docs"

export default function ApiDocsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E2")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ApiDocsView
        endpoints={[]}
        baseUrl=""
        workspace=""
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
