import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { TeamMemorySkeleton } from "@/components/screens/memory/f2-team-memory"

export default async function TeamMemoryLoading() {
  const [t, f2] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.F2"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: f2("title") }]}>
      <TeamMemorySkeleton />
    </AppPage>
  )
}
