import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { SupportSettingsScreen } from "@/components/screens/support/support-settings-screen"
import { pageTitle } from "@/lib/page-title"
import { getSupportSettingsPage } from "@/lib/support/data"

export const generateMetadata = pageTitle("Screens.K3", "title")

// K3: the rules Eve follows with customers, the channels they reach it on and where escalations go. Owners and admins
// only.
export default async function SupportSettingsPage() {
  const [t, k3, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.K3"),
    getSupportSettingsPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: k3("title") }]}>
      <SupportSettingsScreen {...page} />
    </AppPage>
  )
}
