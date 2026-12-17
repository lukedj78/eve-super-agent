import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ProfileSkeleton } from "@/components/screens/settings/g1-profile"

export default async function ProfileLoading() {
  const t = await getTranslations("Settings")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("profile.title") }]}>
      <ProfileSkeleton />
    </AppPage>
  )
}
