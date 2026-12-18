"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// B10: the apps a person turned off for one chat, kept in this browser by chat id. Every connected app is on until it
// is turned off. A new chat has no id until its first message: its choice is held here and saved under the id the
// session gets. Each message carries the list (`chat-screen.tsx`), and the agent offers none of those apps' tools.

const key = (chatId: string) => `eve:chat-apps:${chatId}`

function read(chatId: string | undefined): string[] {
  if (!chatId || typeof window === "undefined") return []
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(key(chatId)) ?? "[]"
    )
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === "string")
      : []
  } catch {
    return []
  }
}

function write(chatId: string, off: readonly string[]) {
  try {
    if (off.length === 0) window.localStorage.removeItem(key(chatId))
    else window.localStorage.setItem(key(chatId), JSON.stringify(off))
  } catch {
    // A browser that keeps nothing still has the choice for as long as the page is open.
  }
}

/** The apps turned off in a chat, and a way to turn one on or off. */
export function useChatApps(chatId: string | undefined) {
  const [off, setOff] = useState<string[]>([])
  const saved = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!chatId || saved.current === chatId) return
    saved.current = chatId
    // A chat that just got its id keeps what was chosen before the first message.
    setOff((current) => {
      if (current.length > 0 && read(chatId).length === 0) {
        write(chatId, current)
        return current
      }
      return read(chatId)
    })
  }, [chatId])
  const toggle = useCallback(
    (id: string, on: boolean) => {
      setOff((current) => {
        const next = on
          ? current.filter((item) => item !== id)
          : [...new Set([...current, id])]
        if (chatId) write(chatId, next)
        return next
      })
    },
    [chatId]
  )
  return { off, toggle }
}
