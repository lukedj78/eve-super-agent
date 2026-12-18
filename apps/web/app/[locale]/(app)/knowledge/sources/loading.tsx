import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SourcesSkeleton } from "@/components/screens/memory/f6-sources"

export default async function SourcesLoading() {
  const [t, f6] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F6"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f6("title") }]}
    >
      <SourcesSkeleton />
    </AppPage>
  )
}
