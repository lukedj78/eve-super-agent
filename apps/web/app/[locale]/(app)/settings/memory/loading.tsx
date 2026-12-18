import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { PersonalMemorySkeleton } from "@/components/screens/memory/f1-personal-memory"

export default async function MemoryLoading() {
  const [t, f1] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.F1"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: f1("title") }]}>
      <PersonalMemorySkeleton />
    </AppPage>
  )
}
