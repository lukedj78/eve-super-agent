"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { WorkstreamsView } from "@/components/screens/memory/f11-workstreams"

export default function WorkstreamsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const f11 = useTranslations("Screens.F11")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f11("title") }]}
    >
      <WorkstreamsView workstreams={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
