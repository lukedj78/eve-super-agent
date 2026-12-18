import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { BrowserScreen } from "@/components/screens/settings/browser-screen"
import { getBrowserPage } from "@/lib/browser/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.G8", "title")

// G8: what Eve's browser keeps for the signed-in person in the active workspace, read on the server.
export default async function BrowserPage() {
  const [t, g8, page] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G8"),
    getBrowserPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g8("title") }]}>
      <BrowserScreen {...page} />
    </AppPage>
  )
}
