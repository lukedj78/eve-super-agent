import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { IntegrationsSkeleton } from "@/components/screens/settings/g2-integrations"

export default async function IntegrationsLoading() {
  const [t, g2] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G2"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g2("title") }]}>
      <IntegrationsSkeleton />
    </AppPage>
  )
}
