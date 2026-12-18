"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { FactoryView } from "@/components/screens/work/e15-factory"
import { useRouter } from "@/i18n/navigation"

export default function FactoryError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E15")
  const router = useRouter()
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <FactoryView
        pullRequests={[]}
        counts={{ open: 0, merged: 0, closed: 0 }}
        repos={[]}
        error={{ digest }}
        onRetry={retry}
        onOpenBoard={() => router.push("/board")}
      />
    </AppPage>
  )
}
