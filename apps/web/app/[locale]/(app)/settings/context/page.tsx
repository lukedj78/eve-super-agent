import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AgentContextScreen } from "@/components/screens/settings/agent-context-screen"
import { getAgentContextPage } from "@/lib/context/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.G3", "title")

// G3: what the signed-in person tells Eve about themselves in the active workspace, read on the server. The form waits
// for Save; what Eve may use holds at once. Only the person reads it.
export default async function AgentContextPage() {
  const [t, g3, page] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G3"),
    getAgentContextPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g3("title") }]}>
      <AgentContextScreen {...page} />
    </AppPage>
  )
}
