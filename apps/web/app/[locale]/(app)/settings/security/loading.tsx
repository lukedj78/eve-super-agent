import { getTranslations } from "next-intl/server"

import { PageFrame } from "@/components/screens/page-frame"
import { SecuritySkeleton } from "@/components/screens/settings/a10-security"

export default async function SecurityLoading() {
  const t = await getTranslations("Settings")
  return (
    <PageFrame crumbs={[t("area"), t("security.title")]}>
      <SecuritySkeleton />
    </PageFrame>
  )
}
