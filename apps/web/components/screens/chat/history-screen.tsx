"use client"

import { useState } from "react"

import { usePathname, useRouter } from "@/i18n/navigation"
import { startNewChat } from "@/lib/chat-history"
import type { HistoryPage } from "@/lib/chats/data"

import { AllConversationsView } from "./b17-all-conversations"

/**
 * B17 on its page: the channel is in the address (?channel=), so a filtered list can be shared and reloads as it was;
 * the search narrows the rows already here. A web conversation opens in the chat when it is one's own, and at its
 * session link otherwise; the channels' conversations are read where they happened.
 */
export function HistoryScreen({
  conversations,
  totals,
  channel,
  own,
}: HistoryPage) {
  const router = useRouter()
  const pathname = usePathname()
  const [query, setQuery] = useState("")
  const mine = new Set(own)
  return (
    <AllConversationsView
      conversations={conversations}
      totals={totals}
      channel={channel}
      query={query}
      onQueryChange={setQuery}
      exportHref={`/api/chats/export${channel === "all" ? "" : `?channel=${channel}`}`}
      hrefOf={(row) =>
        row.channel !== "web"
          ? undefined
          : mine.has(row.id)
            ? `/chat/${encodeURIComponent(row.id)}`
            : `/s/${encodeURIComponent(row.id)}`
      }
      onChannelChange={(next) =>
        router.replace(
          next === "all" ? pathname : `${pathname}?channel=${next}`
        )
      }
      onNewChat={() => {
        startNewChat()
        router.push("/chat")
      }}
    />
  )
}
