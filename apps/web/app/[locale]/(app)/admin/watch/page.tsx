import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { WatchScreen } from "@/components/screens/admin/watch-screen"
import { pageTitle } from "@/lib/page-title"
import { getWatchPage } from "@/lib/watch/data"

export const generateMetadata = pageTitle("Screens.H10", "title")

// H10: the Slack channels Eve reads for alerts and what it does when one fires. Owners and admins only.
export default async function WatchPage() {
  const [t, h10, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H10"),
    getWatchPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h10("title") }]}>
      <WatchScreen {...page} />
    </AppPage>
  )
}
