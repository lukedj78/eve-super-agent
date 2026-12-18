import { getTranslations } from "next-intl/server"
import {
  Skeleton,
  SkeletonGroup,
} from "@eve-super-agent/ui/components/skeleton"

import { AppTopBar } from "@/components/app/app-top-bar"
import { ConversationSkeleton } from "@/components/chat/conversation-skeleton"

// While a chat opens: the shell and the list stay, the conversation panel takes the shape of the chat (board B2,
// loading) after 300ms. The top bar is the real one, the field is a placeholder of its size.
export default async function ChatLoading() {
  const t = await getTranslations("Chat")
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar crumbs={[{ label: t("crumb"), href: "/chat" }, { label: t("loading") }]} />
      <div className="mx-auto box-border flex min-h-0 w-full max-w-[768px] flex-1 flex-col px-6 pt-6 pb-6 max-md:px-4 max-md:pb-4">
        <SkeletonGroup
          label={t("loading")}
          className="flex flex-1 flex-col justify-between"
        >
          <ConversationSkeleton />
          <Skeleton shape="field" className="h-13 w-full" />
        </SkeletonGroup>
      </div>
    </div>
  )
}
