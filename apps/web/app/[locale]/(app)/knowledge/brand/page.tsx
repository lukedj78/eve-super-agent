import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { BrandScreen } from "@/components/screens/memory/brand-screen"
import { getBrandPage } from "@/lib/brand/data"
import { brandView } from "@/lib/brand/view"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.F8", "title")

// F8: the workspace's brand context, read on the server with its versions and Eve's proposal. Owners and admins
// write, restore and decide; members read.
export default async function BrandPage() {
  const [t, f8, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F8"),
    getBrandPage(),
  ])
  const view = page.brand ? await brandView(page.brand) : undefined
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f8("title") }]}
    >
      <BrandScreen
        brand={view?.brand}
        draft={view?.draft}
        proposal={view?.proposal}
        proposalId={page.brand?.proposal?.id}
        readOnly={!page.canEdit}
      />
    </AppPage>
  )
}
