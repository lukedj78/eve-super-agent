import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SharedSessionSkeleton } from "@/components/screens/chat/b4-shared-session"

export default async function SessionLinkLoading() {
  const [t, b4] = await Promise.all([
    getTranslations("Chat"),
    getTranslations("Screens.B4"),
  ])
  return (
    <AppPage
      crumbs={[
        { label: t("crumb"), href: "/chat" },
        { label: b4("pageTitle") },
      ]}
    >
      <SharedSessionSkeleton />
    </AppPage>
  )
}
