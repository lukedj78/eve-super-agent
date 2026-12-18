import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AccessSkeleton } from "@/components/screens/admin/h8-access"

export default async function AccessLoading() {
  const [t, h8] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H8"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h8("title") }]}>
      <AccessSkeleton />
    </AppPage>
  )
}
