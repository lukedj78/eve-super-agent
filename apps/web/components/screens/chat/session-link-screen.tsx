"use client"

import { useRouter } from "@/i18n/navigation"
import { startNewChat } from "@/lib/chat-history"

import { SharedSessionView } from "./b4-shared-session"

const NONE = { title: "", owner: "", started: "", turns: [] }

/** B4 for a link that does not open a live session here: one that leads nowhere, or a colleague's session. */
export function SessionLinkScreen({ owner }: { owner?: string }) {
  const router = useRouter()
  return (
    <SharedSessionView
      session={NONE}
      expired={!owner}
      privateOf={owner}
      onNewChat={() => {
        startNewChat()
        router.push("/chat")
      }}
    />
  )
}
