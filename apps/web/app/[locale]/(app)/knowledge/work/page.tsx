import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WorkstreamsScreen } from "@/components/screens/memory/workstreams-screen"
import { pageTitle } from "@/lib/page-title"
import { getWorkstreamsPage } from "@/lib/workstreams/data"

export const generateMetadata = pageTitle("Screens.F11", "title")

// F11: the person's own work that spans many chats, read on the server, the most recently touched first.
export default async function WorkstreamsPage() {
  const [t, f11, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F11"),
    getWorkstreamsPage(),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f11("title") }]}
    >
      <WorkstreamsScreen
        workstreams={page.workstreams}
        latestChat={page.latestChat}
      />
    </AppPage>
  )
}
