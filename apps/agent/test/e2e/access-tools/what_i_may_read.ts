import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { dataAccess, workspaceToolCaller } from "../lib/knowledge"

// The access tests' window on H12: what Eve may read for this caller, here (a DM, a channel by its role).
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "what_i_may_read")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  return defineTool({
    description: "Say what you may read here.",
    inputSchema: z.object({}),
    async execute() {
      return {
        access,
        level: ctx.session.auth.current?.attributes.access ?? null,
      }
    },
  })
})
