"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { DataRolesView } from "@/components/screens/admin/h12-data-roles"

export default function DataRolesError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h12 = useTranslations("Screens.H12")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h12("title") }]}>
      <DataRolesView
        sources={[]}
        roles={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
