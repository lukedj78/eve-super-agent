"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { AccessView } from "@/components/screens/admin/h8-access"

export default function AccessError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h8 = useTranslations("Screens.H8")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h8("title") }]}>
      <AccessView
        roles={[]}
        places={[]}
        people={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
