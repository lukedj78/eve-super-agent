import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AgentNumberScreen } from "@/components/screens/settings/agent-number-screen"
import { getAgentNumberPage } from "@/lib/agent-number/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.G6", "title")

// G6: the signed-in person's agent number in the active workspace, read (and taken, when it is their turn) on the server.
export default async function AgentNumberPage() {
  const [t, g6, page] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G6"),
    getAgentNumberPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g6("title") }]}>
      <AgentNumberScreen {...page} />
    </AppPage>
  )
}
