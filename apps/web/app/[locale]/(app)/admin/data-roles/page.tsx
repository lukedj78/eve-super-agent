import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { DataRolesScreen } from "@/components/screens/admin/data-roles-screen"
import { getDataRolesPage } from "@/lib/data-roles/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H12", "title")

// H12: which of the workspace's data Eve may read for each person and in each Slack channel. Owners and admins only.
export default async function DataRolesPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>
}) {
  const [t, h12, page, { show }] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H12"),
    getDataRolesPage(),
    searchParams,
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h12("title") }]}>
      <DataRolesScreen
        {...page}
        filter={show === "channels" ? "channels" : "people"}
      />
    </AppPage>
  )
}
