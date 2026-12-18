import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { FilesScreen } from "@/components/screens/work/files-screen"
import { getFilesPage } from "@/lib/drive/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.E3", "title")

// E3: the workspace's drive, the files Eve works on, and Eve's copy with the changes it has not saved yet.
export default async function FilesPage() {
  const [t, page] = await Promise.all([
    getTranslations("Screens.E3"),
    getFilesPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <FilesScreen files={page.files} snapshot={page.snapshot} />
    </AppPage>
  )
}
