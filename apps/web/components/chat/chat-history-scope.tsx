"use client"

import { setChatScope } from "@/lib/chat-history"

/**
 * Sets whose chat list this page reads (lib/chat-history.ts): one list per person and workspace. It renders nothing of
 * its own and sits above everything that reads the list, so the scope is set before any of them renders.
 */
export function ChatHistoryScope({
  owner,
  children,
}: Readonly<{ owner: string; children: React.ReactNode }>) {
  setChatScope(owner)
  return children
}
