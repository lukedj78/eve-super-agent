"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { MembersView } from "@/components/screens/admin/h1-members"

export default function MembersError({ retry }: { retry: () => void }) {
  const t = useTranslations("Admin")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("members.title") }]}>
      <MembersView error onRetry={retry} />
    </AppPage>
  )
}
