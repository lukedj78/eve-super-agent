import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { BrowserSkeleton } from "@/components/screens/settings/g8-browser"

export default async function BrowserLoading() {
  const [t, g8] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G8"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g8("title") }]}>
      <BrowserSkeleton />
    </AppPage>
  )
}
