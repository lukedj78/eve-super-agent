import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { PageFrame } from "@/components/screens/page-frame"
import { ProfileView } from "@/components/screens/settings/g1-profile"
import { saveProfile } from "@/lib/settings/actions"
import { getProfile } from "@/lib/settings/data"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Settings")
  return { title: t("profile.title") }
}

// G1: read on the server for the signed-in person; saved by a server action that checks the session again.
export default async function ProfilePage() {
  const [t, profile] = await Promise.all([
    getTranslations("Settings"),
    getProfile(),
  ])
  return (
    <PageFrame crumbs={[t("area"), t("profile.title")]}>
      <ProfileView profile={profile} onSave={saveProfile} />
    </PageFrame>
  )
}
