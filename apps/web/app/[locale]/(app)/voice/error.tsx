"use client"

import { useTranslations } from "next-intl"

import { AppTopBar } from "@/components/app/app-top-bar"
import { CallView } from "@/components/screens/voice/c1-call"

export default function VoiceError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("App")
  const c1 = useTranslations("Screens.C1")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar
        crumbs={[{ label: t("groups.chat") }, { label: c1("pageTitle") }]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <CallView
          phase="ended"
          lines={[]}
          elapsed="00:00"
          limit="10:00"
          used={0}
          error={{ digest }}
          onRetry={retry}
          onStart={retry}
        />
      </div>
    </div>
  )
}
