import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { CapabilitiesScreen } from "@/components/screens/admin/capabilities-screen"
import { getCapabilitiesPage } from "@/lib/admin/audit"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H2", "title")

// H2: the workspace's modules, read on the server for the workspace the session is active in. Owners and admins turn
// the optional ones on and off; a member reads which are on, with no switch.
export default async function CapabilitiesPage() {
  const [t, h2, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H2"),
    getCapabilitiesPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h2("title") }]}>
      <CapabilitiesScreen {...page} />
    </AppPage>
  )
}
