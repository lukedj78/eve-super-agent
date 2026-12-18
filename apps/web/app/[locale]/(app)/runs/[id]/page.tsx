import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { RunDetailScreen } from "@/components/screens/work/runs-screen"
import { getRunPage } from "@/lib/runs/data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const page = await getRunPage(id).catch(() => null)
  const t = await getTranslations("Screens.E13")
  return { title: page?.run.title ?? t("title") }
}

// E13: one run, every event in order, for someone who may see it; a run of someone else's is not found.
export default async function RunPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [t, page] = await Promise.all([
    getTranslations("Screens.E13"),
    getRunPage(id),
  ])
  if (!page) notFound()
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("title"), href: "/runs" },
        { label: page.run.title },
      ]}
    >
      <RunDetailScreen id={id} {...page} />
    </AppPage>
  )
}
