import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WorkstreamsSkeleton } from "@/components/screens/memory/f11-workstreams"

export default async function WorkstreamsLoading() {
  const [t, f11] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F11"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f11("title") }]}
    >
      <WorkstreamsSkeleton />
    </AppPage>
  )
}
