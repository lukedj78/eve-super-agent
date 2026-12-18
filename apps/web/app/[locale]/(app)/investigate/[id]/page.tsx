import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { InvestigationScreen } from "@/components/screens/workruns/work-runs-screen"
import { getInvestigationPage } from "@/lib/work-runs/data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const page = await getInvestigationPage(id).catch(() => null)
  const t = await getTranslations("Screens.E6")
  return { title: page?.question ?? t("title") }
}

// E6: Eve's answer to "why did this happen?", for every member of the workspace; another workspace's is not found.
export default async function InvestigationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [t, investigation] = await Promise.all([
    getTranslations("Screens.E6"),
    getInvestigationPage(id),
  ])
  if (!investigation) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <InvestigationScreen investigation={investigation} />
    </AppPage>
  )
}
