import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { FactoryScreen } from "@/components/screens/work/factory-screen"
import { getFactoryPage } from "@/lib/factory/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.E15", "title")

// E15: how the software factory did this week, the pull requests it opened and the repos it works on. Every member
// reads it; the workspace's admins onboard a repo.
export default async function FactoryPage() {
  const [t, page] = await Promise.all([
    getTranslations("Screens.E15"),
    getFactoryPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <FactoryScreen {...page} />
    </AppPage>
  )
}
