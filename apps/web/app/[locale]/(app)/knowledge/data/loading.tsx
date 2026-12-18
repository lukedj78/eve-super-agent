import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { DataCatalogueSkeleton } from "@/components/screens/memory/f10-data-catalogue"

export default async function DataCatalogueLoading() {
  const [t, f10] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F10"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f10("title") }]}
    >
      <DataCatalogueSkeleton />
    </AppPage>
  )
}
