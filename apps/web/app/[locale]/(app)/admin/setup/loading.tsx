import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SetupSkeleton } from "@/components/screens/settings/g5-setup"

export default async function SetupLoading() {
  const [t, g5] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.G5"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g5("title") }]}>
      <SetupSkeleton />
    </AppPage>
  )
}
