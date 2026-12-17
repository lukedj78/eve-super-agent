import { ChatList } from "@/components/chat/chat-list"

// B1 and B2: the list of chats in a column beside the conversation. On a phone the list is a sheet
// opened from the conversation's header, so the column is hidden there.
export default function ChatLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <div className="flex min-h-0 flex-1">
      <div className="hidden w-72 flex-none overflow-y-auto border-e border-border-muted md:block">
        <ChatList />
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
