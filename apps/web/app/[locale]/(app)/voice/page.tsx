import { getTranslations } from "next-intl/server"

import { AppTopBar } from "@/components/app/app-top-bar"
import { VoiceScreen } from "@/components/screens/voice/voice-screen"
import { pageTitle } from "@/lib/page-title"
import { getVoicePage } from "@/lib/voice/data"

export const generateMetadata = pageTitle("Screens.C1", "pageTitle")

// C1: talk to Eve out loud, up to the time cap. When voice is not set up here, what is missing.
export default async function VoicePage() {
  const [t, c1, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.C1"),
    getVoicePage(),
  ])
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar
        crumbs={[{ label: t("groups.chat") }, { label: c1("pageTitle") }]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <VoiceScreen {...page} />
      </div>
    </div>
  )
}
