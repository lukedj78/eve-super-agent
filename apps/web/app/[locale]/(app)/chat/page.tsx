import { NewChat } from "@/components/chat/new-chat"
import { getSessionCaller } from "@/lib/session"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Chat", "title")

// B1: a new chat. On the first message it takes the address /chat/{id}, which is B2.
export default async function ChatPage() {
  const caller = await getSessionCaller()
  return <NewChat name={caller?.name.split(" ")[0]} />
}
