"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { ContentDraftView } from "@/components/screens/workruns/e8-content-draft"

export default function ContentDraftError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E8")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ContentDraftView
        draft={{
          title: t("title"),
          kind: "",
          style: "",
          version: 1,
          words: 0,
          edited: "",
          body: [],
        }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
