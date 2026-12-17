import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SecuritySkeleton } from "@/components/screens/settings/a10-security"

export default async function SecurityLoading() {
  const t = await getTranslations("Settings")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("security.title") }]}>
      <SecuritySkeleton />
    </AppPage>
  )
}
