"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { GraphView } from "@/components/screens/knowledge/n10-graph"

export default function GraphError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.knowledge")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
        { label: t("graph") },
      ]}
    >
      <GraphView
        graph={{ nodes: [], edges: [] }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
