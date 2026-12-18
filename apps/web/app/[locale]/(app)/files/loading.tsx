import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { FilesSkeleton } from "@/components/screens/work/e3-files"

export default async function FilesLoading() {
  const t = await getTranslations("Screens.E3")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <FilesSkeleton />
    </AppPage>
  )
}
