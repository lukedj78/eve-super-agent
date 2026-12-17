import { useSyncExternalStore } from "react"

// The list of chats this browser has opened (T-11). eve keeps the conversations themselves, and a URL
// with the session id reopens one; what eve does not hold is "which chats are mine". Until a database
// lists them, the list lives in this browser's localStorage. It stores an id, a title and a time,
// never a message; the title is the start of the first message, so it is work data all the same.
//
// One list per person and workspace (T-14): the key carries both, set by the signed-in layout through
// `setChatScope`, so a second person on the same browser, or the same person in another workspace,
// never sees another list's titles. With no scope nothing is read or written.

export type ChatEntry = { id: string; title: string; updatedAt: number }

const KEY = "eve.chats.v2"
/** The first list had one key for everyone; whose chats it held is unknown, so it is dropped. */
const LEGACY_KEY = "eve.chats.v1"
const MAX_CHATS = 100

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// --- Saved chats ------------------------------------------------------------------------------

let cache: ChatEntry[] | null = null
let scope: string | null = null

const storageKey = () => (scope ? `${KEY}:${scope}` : null)

/**
 * Whose list this page shows: the signed-in person in their active workspace. Called while rendering, before the list
 * is read, so it only resets the cache: a reader rendered after it reads the new list, and nothing is told mid-render.
 */
export function setChatScope(owner: string) {
  if (scope === owner) return
  scope = owner
  cache = null
}

function read(): ChatEntry[] {
  const key = storageKey()
  if (!key) return []
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]")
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
  const key = storageKey()
  try {
    if (key) window.localStorage.setItem(key, JSON.stringify(next))
  } catch {
    // Storage full or blocked: the list lasts for this page only.
  }
  emit()
}

if (typeof window !== "undefined") {
  try {
    window.localStorage.removeItem(LEGACY_KEY)
  } catch {
    // Storage blocked: there is nothing to drop either.
  }
  // Another tab changed the list.
  window.addEventListener("storage", (event) => {
    // null: the other tab cleared all storage.
    if (event.key !== null && event.key !== storageKey()) return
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
