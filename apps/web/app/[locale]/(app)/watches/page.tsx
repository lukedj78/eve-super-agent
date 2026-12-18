import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type { WatchFilter } from "@/components/screens/work/e10-watches"
import { WatchesScreen } from "@/components/screens/work/watches-screen"
import { pageTitle } from "@/lib/page-title"
import { getWatchesPage } from "@/lib/watches/data"

export const generateMetadata = pageTitle("Screens.E10", "title")

const FILTERS: readonly WatchFilter[] = ["all", "price", "stock", "custom"]

// E10: what Eve keeps an eye on for the person, their own watches only. The kind shown is in the address
// (?kind=price|stock|custom), all by default.
export default async function WatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>
}) {
  const requested = (await searchParams).kind
  const filter = FILTERS.find((f) => f === requested) ?? "all"
  const [t, page] = await Promise.all([
    getTranslations("Screens.E10"),
    getWatchesPage(filter),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <WatchesScreen
        watches={page.watches}
        alerts={page.alerts}
        filter={filter}
      />
    </AppPage>
  )
}
