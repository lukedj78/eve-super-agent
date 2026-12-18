import {
  addToLibrary,
  getDb,
  LIBRARY_NAME_MAX_LENGTH,
  LibraryInputError,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { isSharedSpace, workspaceToolCaller } from "../lib/knowledge"
import { askFor } from "../lib/approval-policy"

/** What Eve writes as files: text formats the library keeps and opens safely. */
const FORMATS = {
  markdown: "text/markdown",
  text: "text/plain",
  csv: "text/csv",
  json: "application/json",
} as const

// Files Eve makes are kept in the library (F7), marked as Eve's with the chat they came from: for the person only, or
// for the whole workspace when they ask. In a channel only workspace files, since the chat is not one person's.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "save_to_library")
  if (!caller) return null
  const shared = isSharedSpace(ctx)
  return defineTool({
    // It files Eve's own writing and sends it to no one: the rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Save a file you wrote (a report, a list, a table, a draft) to the library, where the person can open and download it later. Keep it for the person only unless they ask to share it with the workspace.",
    inputSchema: z.object({
      name: z
        .string()
        .min(1)
        .max(LIBRARY_NAME_MAX_LENGTH)
        .describe("The file name with its extension, like q1-report.md."),
      format: z.enum(["markdown", "text", "csv", "json"]),
      content: z.string().min(1).max(1_000_000),
      shareWithWorkspace: z.boolean().default(false),
    }),
    async execute({ name, format, content, shareWithWorkspace }, toolCtx) {
      try {
        const id = await addToLibrary(getDb(), caller.tenantId, caller.userId, {
          name,
          mimeType: FORMATS[format],
          bytes: new TextEncoder().encode(content),
          scope: shareWithWorkspace || shared ? "workspace" : "personal",
          byAgent: true,
          chat: { id: toolCtx.session.id, title: name },
        })
        return {
          saved: true,
          id,
          scope: shareWithWorkspace || shared ? "workspace" : "personal",
          page: "/library",
        }
      } catch (error) {
        if (error instanceof LibraryInputError)
          return {
            saved: false,
            reason: `The file's ${error.code} is not valid.`,
          }
        throw error
      }
    },
  })
})
