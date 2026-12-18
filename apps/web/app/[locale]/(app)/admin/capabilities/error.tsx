"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { CapabilitiesView } from "@/components/screens/admin/h2-capabilities"

export default function CapabilitiesError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h2 = useTranslations("Screens.H2")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h2("title") }]}>
      <CapabilitiesView
        modules={[]}
        workspace=""
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
