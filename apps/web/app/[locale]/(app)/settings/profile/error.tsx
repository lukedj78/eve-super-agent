"use client"

import { useTranslations } from "next-intl"

import { PageFrame } from "@/components/screens/page-frame"
import { ProfileView } from "@/components/screens/settings/g1-profile"

export default function ProfileError({ retry }: { retry: () => void }) {
  const t = useTranslations("Settings")
  return (
    <PageFrame crumbs={[t("area"), t("profile.title")]}>
      <ProfileView error onRetry={retry} />
    </PageFrame>
  )
}
