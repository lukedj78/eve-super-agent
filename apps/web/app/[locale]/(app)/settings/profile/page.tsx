import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { pageTitle } from "@/lib/page-title"
import { ProfileView } from "@/components/screens/settings/g1-profile"
import { saveProfile } from "@/lib/settings/actions"
import { getProfile } from "@/lib/settings/data"

export const generateMetadata = pageTitle("Settings", "profile.title")

// G1: read on the server for the signed-in person; saved by a server action that checks the session again.
export default async function ProfilePage() {
  const [t, profile] = await Promise.all([
    getTranslations("Settings"),
    getProfile(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("profile.title") }]}>
      <ProfileView profile={profile} onSave={saveProfile} />
    </AppPage>
  )
}
