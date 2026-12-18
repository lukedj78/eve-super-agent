import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { TeamMemoryScreen } from "@/components/screens/memory/team-memory-screen"
import { getTeamMemoryPage } from "@/lib/memory/data"
import { teamMemoryView } from "@/lib/memory/view"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.F2", "title")

// F2: the active workspace's team facts, read on the server. Owners and admins change them and review what Eve
// suggests; members read them. Every write is a server action that checks the role again.
export default async function TeamMemoryPage() {
  const [t, f2, page] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.F2"),
    getTeamMemoryPage(),
  ])
  const { memories, suggestions } = await teamMemoryView([
    ...page.memories,
    ...page.suggestions,
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: f2("title") }]}>
      <TeamMemoryScreen
        memories={memories}
        suggestions={suggestions}
        readOnly={!page.canEdit}
      />
    </AppPage>
  )
}
