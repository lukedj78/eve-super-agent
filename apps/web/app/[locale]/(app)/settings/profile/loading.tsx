import { getTranslations } from "next-intl/server"

import { PageFrame } from "@/components/screens/page-frame"
import { ProfileSkeleton } from "@/components/screens/settings/g1-profile"

export default async function ProfileLoading() {
  const t = await getTranslations("Settings")
  return (
    <PageFrame crumbs={[t("area"), t("profile.title")]}>
      <ProfileSkeleton />
    </PageFrame>
  )
}
