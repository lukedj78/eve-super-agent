import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SchedulesSkeleton } from "@/components/screens/memory/f5-schedules"

export default async function SchedulesLoading() {
  const [t, f5] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F5"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f5("title") }]}
    >
      <SchedulesSkeleton />
    </AppPage>
  )
}
