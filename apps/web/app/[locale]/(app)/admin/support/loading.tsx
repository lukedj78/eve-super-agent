import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SupportSettingsSkeleton } from "@/components/screens/support/k3-support-settings"

export default async function SupportSettingsLoading() {
  const [t, k3] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.K3"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: k3("title") }]}>
      <SupportSettingsSkeleton />
    </AppPage>
  )
}
