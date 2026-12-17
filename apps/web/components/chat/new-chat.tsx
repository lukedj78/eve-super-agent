"use client"

import { useFreshKey } from "@/lib/chat-history"

import { ChatScreen } from "./chat-screen"

/** A new chat; pressing "New chat" in the list gives it a new key, which starts the screen over. */
export function NewChat() {
  return <ChatScreen key={useFreshKey()} />
}
