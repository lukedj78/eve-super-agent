import { ChatScreen } from "@/components/chat/chat-screen"
import { getSessionCaller } from "@/lib/session"

// B1 and B2 of the wireframes: a new chat, which turns into the conversation on the first message.
// Shareable URLs and the conversation list arrive with T-11.
export default async function ChatPage() {
  const caller = await getSessionCaller()
  return <ChatScreen name={caller?.name.split(" ")[0]} />
}
