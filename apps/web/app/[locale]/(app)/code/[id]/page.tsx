import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { CodeRunScreen } from "@/components/screens/workruns/work-runs-screen"
import { getCodeRunPage } from "@/lib/work-runs/data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const page = await getCodeRunPage(id).catch(() => null)
  const t = await getTranslations("Screens.E4")
  return { title: page?.run.title ?? t("title") }
}

// E4: a coding task Eve runs in a sandbox, for every member of the workspace; another workspace's is not found.
export default async function CodeRunPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [t, page] = await Promise.all([
    getTranslations("Screens.E4"),
    getCodeRunPage(id),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: page.run.title }]}>
      <CodeRunScreen id={id} {...page} />
    </AppPage>
  )
}
