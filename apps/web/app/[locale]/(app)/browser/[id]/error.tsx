"use client"

import { useTranslations } from "next-intl"

import { AppTopBar } from "@/components/app/app-top-bar"
import { BrowserSessionView } from "@/components/screens/browser/d1-browser-session"

export default function BrowserSessionError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Screens.D1")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar crumbs={[{ label: t("crumb") }, { label: t("pageTitle") }]} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <BrowserSessionView
          session={{
            title: t("pageTitle"),
            device: "browser",
            status: "stopped",
            turns: [],
            shots: [],
          }}
          error={{ digest }}
          onRetry={retry}
        />
      </div>
    </div>
  )
}
