import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AgentNumberSkeleton } from "@/components/screens/settings/g6-agent-number"

export default async function AgentNumberLoading() {
  const [t, g6] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G6"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g6("title") }]}>
      <AgentNumberSkeleton />
    </AppPage>
  )
}
