import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AgentContextSkeleton } from "@/components/screens/settings/g3-agent-context"

export default async function AgentContextLoading() {
  const [t, g3] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G3"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g3("title") }]}>
      <AgentContextSkeleton />
    </AppPage>
  )
}
