import { NewChat } from "@/components/chat/new-chat"
import { getSessionCaller, getSessionWorkspace } from "@/lib/session"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Chat", "title")

// B1: a new chat. On the first message it takes the address /chat/{id}, which is B2. `?draft=` puts a first message
// in the field (setup's first task, G5); nothing is sent until the person sends it.
export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [caller, workspace, query] = await Promise.all([
    getSessionCaller(),
    getSessionWorkspace(),
    searchParams,
  ])
  const draft =
    typeof query.draft === "string" ? query.draft.slice(0, 500) : undefined
  return (
    <NewChat
      name={caller?.name.split(" ")[0]}
      workspace={workspace?.name}
      draft={draft}
    />
  )
}
