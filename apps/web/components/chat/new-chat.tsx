"use client"

import { useFreshKey } from "@/lib/chat-history"

import type { ChatConnection } from "@/components/screens/chat/b10-connections-menu"
import type { DeviceChoice } from "@/components/screens/chat/b1-device-picker"

import { ChatScreen, type ChatSetup } from "./chat-screen"

/** A new chat; pressing "New chat" in the list gives it a new key, which starts the screen over. */
export function NewChat({
  name,
  workspace,
  draft,
  inspector,
  setup,
  connections,
  device,
}: {
  name?: string | undefined
  workspace?: string | undefined
  draft?: string | undefined
  inspector?: boolean
  setup?: ChatSetup | undefined
  connections?: readonly ChatConnection[] | undefined
  device?: DeviceChoice | null | undefined
}) {
  return (
    <ChatScreen
      key={useFreshKey()}
      name={name}
      workspace={workspace}
      draft={draft}
      inspector={inspector}
      setup={setup}
      connections={connections}
      device={device}
    />
  )
}
