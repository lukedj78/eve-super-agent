import { getTranslations } from "next-intl/server"

import { AppTopBar } from "@/components/app/app-top-bar"
import { CallSkeleton } from "@/components/screens/voice/c1-call"

export default async function VoiceLoading() {
  const [t, c1] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.C1"),
  ])
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar
        crumbs={[{ label: t("groups.chat") }, { label: c1("pageTitle") }]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <CallSkeleton />
      </div>
    </div>
  )
}
