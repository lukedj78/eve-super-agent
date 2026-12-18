import { isChatChannel } from "@eve-super-agent/db"
import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { HistoryScreen } from "@/components/screens/chat/history-screen"
import { getHistoryPage } from "@/lib/chats/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.B17", "title")

// B17: every conversation with Eve, on the web and in the channels, with what each used this month. Outside the chat's
// own column: it is a page of records, not a conversation.
export default async function ChatHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ channel?: string }>
}) {
  const { channel } = await searchParams
  const [t, b17, page] = await Promise.all([
    getTranslations("Chat"),
    getTranslations("Screens.B17"),
    getHistoryPage(isChatChannel(channel) ? channel : "all"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("crumb"), href: "/chat" }, { label: b17("title") }]}
    >
      <HistoryScreen {...page} />
    </AppPage>
  )
}
