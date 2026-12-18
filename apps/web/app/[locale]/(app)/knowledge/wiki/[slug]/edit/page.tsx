import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WikiEditorScreen } from "@/components/screens/knowledge/knowledge-screens"
import { knowledgeWords } from "@/lib/knowledge/view"
import { getWikiPage } from "@/lib/knowledge/wiki-data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const page = await getWikiPage((await params).slug).catch(() => null)
  const t = await getTranslations("Screens.N8")
  return {
    title: page ? t("title", { title: page.page.title }) : t("errorPageTitle"),
  }
}

// N8: a page and Eve's proposed edits to it. A new version of the page (an approval, another person's save) starts the
// form again from it.
export default async function EditWikiPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [t, words, found] = await Promise.all([
    getTranslations("Screens.knowledge"),
    knowledgeWords(),
    getWikiPage(decodeURIComponent(slug)),
  ])
  if (!found) notFound()
  const { page } = found
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
        { label: page.title, href: `/knowledge/wiki/${page.slug}` },
        { label: t("edit") },
      ]}
    >
      <WikiEditorScreen
        key={page.currentVersion}
        page={{
          id: page.id,
          slug: page.slug,
          title: page.title,
          body: page.body,
          tags: page.tags,
        }}
        proposals={page.proposals
          .filter((p) => p.kind === "edit")
          .map(words.proposal)}
      />
    </AppPage>
  )
}
