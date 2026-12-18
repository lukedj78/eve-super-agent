import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { GraphView } from "@/components/screens/knowledge/n10-graph"
import { wikiGraph } from "@/lib/knowledge/view"
import { getWikiGraph } from "@/lib/knowledge/wiki-data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.N10", "title")

// N10: the reader's pages, their documents and tags, and the links between them; ?focus= starts on one node.
export default async function GraphPage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string }>
}) {
  const [t, graph, { focus }] = await Promise.all([
    getTranslations("Screens.knowledge"),
    getWikiGraph(),
    searchParams,
  ])
  const data = wikiGraph(graph)
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
        { label: t("graph") },
      ]}
    >
      <GraphView
        graph={data}
        focus={data.nodes.some((n) => n.id === focus) ? focus : null}
      />
    </AppPage>
  )
}
