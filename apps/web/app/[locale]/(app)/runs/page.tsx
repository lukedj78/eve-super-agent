import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type { RunFilter } from "@/components/screens/work/e13-runs"
import { RunsScreen } from "@/components/screens/work/runs-screen"
import { pageTitle } from "@/lib/page-title"
import { getRunsPage } from "@/lib/runs/data"

export const generateMetadata = pageTitle("Screens.E13", "title")

const FILTERS: readonly RunFilter[] = ["all", "needs-you", "failed"]

// E13: Eve's browser runs, the whole workspace's for an owner or admin and one's own for anyone else. The filter is in
// the address (?filter=needs-you|failed), all by default.
export default async function RunsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const requested = (await searchParams).filter
  const filter = FILTERS.find((f) => f === requested) ?? "all"
  const [t, page] = await Promise.all([
    getTranslations("Screens.E13"),
    getRunsPage(filter),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <RunsScreen runs={page.runs} stats={page.stats} filter={filter} />
    </AppPage>
  )
}
