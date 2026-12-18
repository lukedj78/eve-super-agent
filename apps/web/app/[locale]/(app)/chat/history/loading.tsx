import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AllConversationsSkeleton } from "@/components/screens/chat/b17-all-conversations"

export default async function ChatHistoryLoading() {
  const [t, b17] = await Promise.all([
    getTranslations("Chat"),
    getTranslations("Screens.B17"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("crumb"), href: "/chat" }, { label: b17("title") }]}
    >
      <AllConversationsSkeleton />
    </AppPage>
  )
}
