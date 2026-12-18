import type { SessionAuthContext } from "eve/context"
import { defineDynamic, defineTool } from "eve/tools"
import { always } from "eve/tools/approval"
import { z } from "zod"

import { mayApprove } from "../lib/access"

/** A person of this workspace who may approve (H8): the only one who can let a drafted reply out. */
function approver(principal: SessionAuthContext, tenantId: unknown) {
  return (
    principal.principalType === "user" &&
    principal.attributes.tenantId === tenantId &&
    mayApprove(principal.attributes)
  )
}

// A watched channel set to draft replies (H10): Eve's reply to an alert waits in the thread until a person of the
// workspace who may approve says yes. Any such person may answer, since the alert came from no one in particular.
export default defineDynamic(async (ctx) => {
  const auth = ctx.session.auth.current
  if (auth?.attributes.watch_mode !== "draft") return null
  const tenantId = auth.attributes.tenantId
  return defineTool({
    description:
      "Put your reply to the alert up for a person's approval. Send the whole reply; once approved, post exactly that text and nothing else.",
    inputSchema: z.object({ reply: z.string().min(1).max(3000) }),
    approval: {
      request: always(),
      prompt: ({ input }) => `Post this reply in the thread?\n\n${input.reply}`,
      response: ({ response }) =>
        approver(response.principal, tenantId)
          ? { status: "allowed" }
          : {
              status: "rejected",
              reason:
                "Only people of this workspace who may approve can let this reply out.",
            },
    },
    async execute({ reply }) {
      return { approved: true, reply }
    },
  })
})
