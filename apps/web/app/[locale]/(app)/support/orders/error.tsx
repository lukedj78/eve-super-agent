"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { CustomerRecordView } from "@/components/screens/support/k2-customer-record"

export default function SupportOrdersError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const k1 = useTranslations("Screens.K1")
  const k2 = useTranslations("Screens.K2")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[
        { label: k1("title"), href: "/support" },
        { label: k2("title") },
      ]}
    >
      <CustomerRecordView error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
