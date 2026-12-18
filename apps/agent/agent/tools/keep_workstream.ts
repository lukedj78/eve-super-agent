import {
  getDb,
  keepWorkstream,
  WORKSTREAM_NAME_MAX_LENGTH,
  WORKSTREAM_STATUSES,
  WORKSTREAM_TEXT_MAX_LENGTH,
  WorkstreamInputError,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { isSharedSpace, workspaceToolCaller } from "../lib/knowledge"
import { askFor } from "../lib/approval-policy"

// Ongoing work kept from chats (F11): Eve writes down a piece of work the person has going, or brings one up to date,
// with this chat added to its chats. Only the person's own, in their workspace; they see it on the Ongoing work page and
// can forget it there. Not offered in a channel, where the work would be someone else's.
export default defineDynamic(async (ctx) => {
  if (isSharedSpace(ctx)) return null
  const caller = await workspaceToolCaller(ctx, "keep_workstream")
  if (!caller) return null
  return defineTool({
    // A note only the person and Eve read: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Keep track of a piece of work the person has going across chats: a project, a request you are waiting on, something to pick up later. Leave out id for new work; pass the id you were given to update it. Use it when the work is real and will last beyond this chat, not for one-off questions.",
    inputSchema: z.object({
      id: z
        .string()
        .max(100)
        .optional()
        .describe("The id of work you were told about, to update it."),
      name: z.string().min(1).max(WORKSTREAM_NAME_MAX_LENGTH),
      status: z.enum(WORKSTREAM_STATUSES),
      summary: z
        .string()
        .min(1)
        .max(WORKSTREAM_TEXT_MAX_LENGTH)
        .describe("Where it stands, in one or two sentences."),
      nextStep: z.string().max(WORKSTREAM_TEXT_MAX_LENGTH).optional(),
    }),
    async execute(input, toolCtx) {
      try {
        const id = await keepWorkstream(
          getDb(),
          caller.tenantId,
          caller.userId,
          { ...input, chatId: toolCtx.session.id }
        )
        if (!id)
          return { kept: false, reason: "No work of this person has that id." }
        return { kept: true, id, page: "/knowledge/work" }
      } catch (error) {
        if (error instanceof WorkstreamInputError)
          return { kept: false, reason: `The ${error.code} is not valid.` }
        throw error
      }
    },
  })
})
