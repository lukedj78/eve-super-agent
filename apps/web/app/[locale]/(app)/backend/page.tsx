import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ServiceScreen } from "@/components/screens/work/service-screen"
import { pageTitle } from "@/lib/page-title"
import { getServicePage } from "@/lib/service/data"

export const generateMetadata = pageTitle("Screens.E12", "title")

// E12: whether the workspace's service answers, how fast, which version runs, and a try of its statistics.
export default async function ServicePage() {
  const [t, page] = await Promise.all([
    getTranslations("Screens.E12"),
    getServicePage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ServiceScreen {...page} />
    </AppPage>
  )
}
