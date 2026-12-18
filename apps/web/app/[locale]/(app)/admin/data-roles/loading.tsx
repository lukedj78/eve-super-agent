import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { DataRolesSkeleton } from "@/components/screens/admin/h12-data-roles"

export default async function DataRolesLoading() {
  const [t, h12] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H12"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h12("title") }]}>
      <DataRolesSkeleton />
    </AppPage>
  )
}
