import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AuditSkeleton } from "@/components/screens/admin/h5-audit"

export default async function AuditLoading() {
  const [t, h5] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H5"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h5("title") }]}>
      <AuditSkeleton />
    </AppPage>
  )
}
