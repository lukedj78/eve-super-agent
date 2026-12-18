import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { LibrarySkeleton } from "@/components/screens/memory/f7-library"

export default async function LibraryLoading() {
  const [t, f7] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F7"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f7("title") }]}
    >
      <LibrarySkeleton />
    </AppPage>
  )
}
