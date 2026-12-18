import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { CapabilitiesSkeleton } from "@/components/screens/admin/h2-capabilities"

export default async function CapabilitiesLoading() {
  const [t, h2] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H2"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h2("title") }]}>
      <CapabilitiesSkeleton actions={0} counted={false} />
    </AppPage>
  )
}
