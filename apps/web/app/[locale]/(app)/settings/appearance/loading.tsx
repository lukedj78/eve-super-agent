import { getTranslations } from "next-intl/server"

import { PageFrame } from "@/components/screens/page-frame"
import { AppearanceSkeleton } from "@/components/screens/settings/g4-appearance"

export default async function AppearanceLoading() {
  const t = await getTranslations("Settings")
  return (
    <PageFrame crumbs={[t("area"), t("appearance.title")]}>
      <AppearanceSkeleton />
    </PageFrame>
  )
}
