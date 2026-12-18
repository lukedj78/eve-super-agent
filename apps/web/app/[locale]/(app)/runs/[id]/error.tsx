"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { useRouter } from "@/i18n/navigation"
import { RunDetailView } from "@/components/screens/work/e13-runs"

export default function RunError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.E13")
  const router = useRouter()
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("area") }, { label: t("title"), href: "/runs" }]}
    >
      <RunDetailView
        run={{
          id: "",
          title: t("runTitle"),
          startedAt: "",
          duration: "",
          outcome: "running",
          sites: [],
          askedBy: "",
          channel: "",
        }}
        events={[]}
        error={{ digest }}
        onRetry={retry}
        onBack={() => router.push("/runs")}
      />
    </AppPage>
  )
}
