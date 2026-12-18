"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { ApprovalsView } from "@/components/screens/admin/h4-approvals"

export default function ApprovalsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h4 = useTranslations("Screens.H4")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h4("title") }]}>
      <ApprovalsView
        defaults={{ newTools: "ask", expiry: "24h", answeredBy: "requester" }}
        rules={[]}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
