import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AppearanceSkeleton } from "@/components/screens/settings/g4-appearance"

export default async function AppearanceLoading() {
  const t = await getTranslations("Settings")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("appearance.title") }]}>
      <AppearanceSkeleton />
    </AppPage>
  )
}
