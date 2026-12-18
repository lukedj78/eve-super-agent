import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { ContentDraftScreen } from "@/components/screens/workruns/work-runs-screen"
import { getContentDraftPage } from "@/lib/work-runs/data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const page = await getContentDraftPage(id).catch(() => null)
  const t = await getTranslations("Screens.E8")
  return { title: page?.draft.title ?? t("title") }
}

// E8: a piece Eve wrote beside the reviewer's verdict, for every member of the workspace; another workspace's is not
// found.
export default async function ContentDraftPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [t, page] = await Promise.all([
    getTranslations("Screens.E8"),
    getContentDraftPage(id),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: page.draft.title }]}>
      <ContentDraftScreen {...page} />
    </AppPage>
  )
}
