import { useSyncExternalStore } from "react"

// The list of chats this browser has opened (T-11). eve keeps the conversations themselves, and a URL
// with the session id reopens one; what eve does not hold is "which chats are mine", which needs a
// database and a signed-in person (T-12). Until then the list lives in this browser's localStorage.
// It stores an id, a title and a time, never a message.

export type ChatEntry = { id: string; title: string; updatedAt: number }

const KEY = "eve.chats.v1"
const MAX_CHATS = 100

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// --- Saved chats ------------------------------------------------------------------------------

let cache: ChatEntry[] | null = null

function read(): ChatEntry[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]")
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is ChatEntry =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.updatedAt === "number"
    )
  } catch {
    return []
  }
}

const chats = () => (cache ??= read())

function write(next: ChatEntry[]) {
  cache = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked: the list lasts for this page only.
  }
  emit()
}

if (typeof window !== "undefined") {
  // Another tab changed the list.
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return
    cache = null
    emit()
  })
}

/** The saved chats, newest first; `null` on the server and while hydrating, so a screen can show a skeleton. */
export function useChats(): ChatEntry[] | null {
  return useSyncExternalStore(subscribe, chats, () => null)
}

/** Adds a chat or moves it to the top. An existing title is kept; `title` fills an empty one. */
export function saveChat(id: string, title: string) {
  const current = chats()
  const existing = current.find((chat) => chat.id === id)
  const entry: ChatEntry = {
    id,
    title: existing?.title || title,
    updatedAt: Date.now(),
  }
  write(
    [entry, ...current.filter((chat) => chat.id !== id)].slice(0, MAX_CHATS)
  )
}

/** Forgets a chat in this browser. The conversation itself stays in eve. */
export function forgetChat(id: string) {
  write(chats().filter((chat) => chat.id !== id))
}

// --- Which chat is open, and the new-chat counter ---------------------------------------------

let active: string | null = null
let fresh = 0

/** The id of the chat on screen, for the list to mark; `null` for a new chat. */
export const useActiveChat = () =>
  useSyncExternalStore(
    subscribe,
    () => active,
    () => null
  )

/** Changes each time "New chat" is pressed; a screen keyed on it starts over. */
export const useFreshKey = () =>
  useSyncExternalStore(
    subscribe,
    () => fresh,
    () => 0
  )

export function setActiveChat(id: string | null) {
  if (active === id) return
  active = id
  emit()
}

export function startNewChat() {
  fresh += 1
  active = null
  emit()
}
