import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { SetupScreen } from "@/components/screens/settings/setup-screen"
import { pageTitle } from "@/lib/page-title"
import { getSetupPage } from "@/lib/setup/data"

export const generateMetadata = pageTitle("Screens.G5", "title")

// G5: getting Eve running in this workspace, for owners and admins. Every check runs on the server when the page loads;
// a member gets the page that does not exist.
export default async function SetupPage() {
  const [t, g5, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.G5"),
    getSetupPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g5("title") }]}>
      <SetupScreen {...page} />
    </AppPage>
  )
}
