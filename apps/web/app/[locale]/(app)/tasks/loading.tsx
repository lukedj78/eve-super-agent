import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { TasksSkeleton } from "@/components/screens/work/e1-tasks"

export default async function TasksLoading() {
  const t = await getTranslations("Screens.E1")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <TasksSkeleton />
    </AppPage>
  )
}
