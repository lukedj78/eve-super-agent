import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SchedulesScreen } from "@/components/screens/memory/schedules-screen"
import { pageTitle } from "@/lib/page-title"
import { getSchedulesPage } from "@/lib/schedules/data"
import { schedulesView } from "@/lib/schedules/view"

export const generateMetadata = pageTitle("Screens.F5", "title")

// F5: the person's own schedules in this workspace, read on the server with their next run in the person's zone, and
// under them the run that waits for an answer, or else the latest one.
export default async function SchedulesPage() {
  const [t, f5, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F5"),
    getSchedulesPage(),
  ])
  const view = await schedulesView(page.schedules, page.run, page.timeZone)
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f5("title") }]}
    >
      <SchedulesScreen
        schedules={view.schedules}
        drafts={view.drafts}
        run={view.run}
      />
    </AppPage>
  )
}
