import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type { BoardFilter } from "@/components/screens/work/e16-board"
import { BoardScreen } from "@/components/screens/work/factory-screen"
import { getBoardPage } from "@/lib/factory/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.E16", "title")

const FILTERS: readonly BoardFilter[] = ["all", "github", "slack"]

// E16: every thread the factory takes part in. Where they come from (?source=github|slack) and the thread open
// (?thread=id) are in the address.
export default async function BoardPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string; thread?: string }>
}) {
  const query = await searchParams
  const filter = FILTERS.find((f) => f === query.source) ?? "all"
  const [t, page] = await Promise.all([
    getTranslations("Screens.E16"),
    getBoardPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <BoardScreen
        threads={page.threads}
        messages={page.messages}
        filter={filter}
        selectedId={query.thread}
      />
    </AppPage>
  )
}
