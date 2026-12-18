import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SkillsSkeleton } from "@/components/screens/memory/f4-skills"

export default async function SkillsLoading() {
  const [t, f4] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F4"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f4("title") }]}
    >
      <SkillsSkeleton />
    </AppPage>
  )
}
