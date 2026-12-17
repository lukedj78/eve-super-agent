"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { ProfileView } from "@/components/screens/settings/g1-profile"

export default function ProfileError({ retry }: { retry: () => void }) {
  const t = useTranslations("Settings")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("profile.title") }]}>
      <ProfileView error onRetry={retry} />
    </AppPage>
  )
}
