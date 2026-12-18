import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { DocumentScreen } from "@/components/screens/knowledge/knowledge-screens"
import { getDocumentPage } from "@/lib/knowledge/data"
import { knowledgeWords } from "@/lib/knowledge/view"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const page = await getDocumentPage((await params).id).catch(() => null)
  const t = await getTranslations("Screens.N3")
  return { title: page?.document.title ?? t("errorPageTitle") }
}

// N3: one document the reader may open; one they may not is not found, the same as one that does not exist.
export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [t, words, page] = await Promise.all([
    getTranslations("Screens.knowledge"),
    knowledgeWords(),
    getDocumentPage(id),
  ])
  if (!page) notFound()
  const { document } = page
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: document.title },
      ]}
    >
      <DocumentScreen
        document={words.document(document)}
        content={document.content}
        versions={document.versions.map(words.version)}
        pages={page.pages}
        manager={page.manager}
      />
    </AppPage>
  )
}
