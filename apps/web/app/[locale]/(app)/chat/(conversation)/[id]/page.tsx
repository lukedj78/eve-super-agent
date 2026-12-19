import { ChatScreen } from "@/components/chat/chat-screen"
import { isManager } from "@/lib/admin/audit"
import { getChatDevice } from "@/lib/chats/data"
import { getChatConnections } from "@/lib/integrations/data"
import { getSessionCaller, getSessionTenant } from "@/lib/session"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Chat", "conversation")

// B2: a saved conversation. The page is the address you can share or bookmark; eve holds the messages,
// and the screen replays the session from its start and follows a reply that is still running.
export default async function ConversationPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>
}) {
  const { id } = await params
  const [caller, tenant, connections, device] = await Promise.all([
    getSessionCaller(),
    getSessionTenant(),
    getChatConnections(),
    getChatDevice(id),
  ])
  return (
    <ChatScreen
      key={id}
      sessionId={id}
      name={caller?.name.split(" ")[0]}
      inspector={tenant ? isManager(tenant) : false}
      connections={connections}
      device={device}
    />
  )
}
