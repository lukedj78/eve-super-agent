import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { FactoryRunScreen } from "@/components/screens/work/factory-screen"
import { getFactoryRunPage } from "@/lib/factory/data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const page = await getFactoryRunPage(id).catch(() => null)
  const t = await getTranslations("Screens.E5")
  return { title: page?.run.title ?? t("title") }
}

// E5: one ticket through the factory's five stations, for every member of the workspace; another workspace's run is
// not found.
export default async function FactoryRunPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [t, page] = await Promise.all([
    getTranslations("Screens.E15"),
    getFactoryRunPage(id),
  ])
  if (!page) notFound()
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("title"), href: "/factory" },
        { label: page.run.title },
      ]}
    >
      <FactoryRunScreen id={id} {...page} />
    </AppPage>
  )
}
