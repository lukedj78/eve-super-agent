import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ServiceStatusSkeleton } from "@/components/screens/work/e12-service-status"

export default async function ServiceLoading() {
  const t = await getTranslations("Screens.E12")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ServiceStatusSkeleton />
    </AppPage>
  )
}
