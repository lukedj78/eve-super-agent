import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SupportConsoleSkeleton } from "@/components/screens/support/k1-support-console"

export default async function SupportLoading() {
  const [t, k1] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.K1"),
  ])
  return (
    <AppPage crumbs={[{ label: t("groups.work") }, { label: k1("title") }]}>
      <SupportConsoleSkeleton />
    </AppPage>
  )
}
