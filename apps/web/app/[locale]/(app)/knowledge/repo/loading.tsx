import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { RepoMemorySkeleton } from "@/components/screens/memory/f9-repo-memory"

export default async function RepoMemoryLoading() {
  const [t, f9] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F9"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f9("title") }]}
    >
      <RepoMemorySkeleton />
    </AppPage>
  )
}
