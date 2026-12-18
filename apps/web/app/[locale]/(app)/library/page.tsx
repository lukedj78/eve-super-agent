import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { LibraryScreen } from "@/components/screens/memory/library-screen"
import { pageTitle } from "@/lib/page-title"
import { getLibraryPage } from "@/lib/library/data"

export const generateMetadata = pageTitle("Screens.F7", "title")

// F7: the files the person can see in this workspace (the workspace's and their own), read on the server, newest
// first.
export default async function LibraryPage() {
  const [t, f7, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F7"),
    getLibraryPage(),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f7("title") }]}
    >
      <LibraryScreen assets={page.assets} chats={page.chats} />
    </AppPage>
  )
}
