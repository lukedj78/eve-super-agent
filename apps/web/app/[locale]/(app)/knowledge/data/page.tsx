import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { DataCatalogueScreen } from "@/components/screens/memory/data-catalogue-screen"
import { pageTitle } from "@/lib/page-title"
import { getDataCataloguePage } from "@/lib/data-catalogue/data"

export const generateMetadata = pageTitle("Screens.F10", "title")

// F10: the tables of company data documented for Eve, and whether it may query each. Owners and admins only.
export default async function DataCataloguePage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>
}) {
  const { model } = await searchParams
  const [t, f10, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F10"),
    getDataCataloguePage(typeof model === "string" ? model : undefined),
  ])
  if (!page) notFound()
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f10("title") }]}
    >
      <DataCatalogueScreen {...page} />
    </AppPage>
  )
}
