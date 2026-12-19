import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"

// A watched channel set to draft replies (H10): Eve's reply to an alert waits in the thread for a yes from a person of
// the workspace who may answer under the approval policy (H4) and whose access lets them approve (H8).
export default defineDynamic(async (ctx) => {
  const auth = ctx.session.auth.current
  if (auth?.attributes.watch_mode !== "draft") return null
  return defineTool({
    description:
      "Put your reply to the alert up for a person's approval. Send the whole reply; once approved, post exactly that text and nothing else.",
    inputSchema: z.object({ reply: z.string().min(1).max(3000) }),
    // It goes into a channel others read: a post, which the approval policy (H4) asks about by default.
    approval: askFor(
      "post",
      ({ input }) => `Post this reply in the thread?\n\n${String(input.reply)}`
    ),
    async execute({ reply }) {
      return { approved: true, reply }
    },
  })
})
