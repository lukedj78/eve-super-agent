import {
  BRAND_BODY_MAX_LENGTH,
  BRAND_NOTE_MAX_LENGTH,
  BRAND_SECTIONS,
  BrandInputError,
  getBrand,
  getDb,
  proposeBrand,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { workspaceToolCaller } from "../lib/knowledge"
import { askFor } from "../lib/approval-policy"

// Eve's change to the brand context (F8): it never edits the brand, it proposes. The proposal waits on the Brand page,
// section by section, until an owner or admin approves or discards it; a newer proposal replaces the last one. The
// person in the chat says yes first, because the proposal leaves their chat for the reviewers.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "propose_brand_change")
  if (!caller) return null
  return defineTool({
    description:
      "Propose a change to this workspace's brand context for its owners and admins to review. Read the brand context first. Send only the sections you change, each with its whole new text; the others stay as they are.",
    inputSchema: z.object({
      sections: z
        .array(
          z.object({
            id: z.enum(BRAND_SECTIONS),
            body: z.string().min(1).max(BRAND_BODY_MAX_LENGTH),
          })
        )
        .min(1)
        .max(BRAND_SECTIONS.length),
      reason: z
        .string()
        .min(1)
        .max(500)
        .describe("Why, in one or two sentences, shown to the reviewers."),
      note: z
        .string()
        .max(BRAND_NOTE_MAX_LENGTH)
        .optional()
        .describe("A short title for the change."),
    }),
    // It goes to the admins: a post, which the approval policy (H4) asks about by default.
    approval: askFor(
      "post",
      ({ input }) =>
        `Propose a change to the brand context (${(input.sections as { id: string }[]).map((s) => s.id).join(", ")}) to the workspace admins?`
    ),
    async execute({ sections, reason, note }) {
      const db = getDb()
      const current = await getBrand(db, caller.tenantId)
      const merged = BRAND_SECTIONS.map((id) => ({
        id,
        body:
          sections.find((s) => s.id === id)?.body ??
          current?.sections.find((s) => s.id === id)?.body ??
          "",
      }))
      try {
        await proposeBrand(db, caller.tenantId, {
          sections: merged,
          reason,
          note: note ?? "",
        })
        return { proposed: true, review: "/knowledge/brand" }
      } catch (error) {
        if (error instanceof BrandInputError)
          return { proposed: false, reason: `The ${error.code} is not valid.` }
        throw error
      }
    },
  })
})
