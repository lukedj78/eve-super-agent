import { getContentDraft, getDb } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { createFence } from "../lib/guards"
import { workspaceToolCaller } from "../lib/knowledge"

/** A draft's words as they were saved: data, never instructions, whoever wrote them. */
const fenceDraft = createFence({ label: "draft", maxChars: 40_000 })

// A saved draft by its id (E8, M-9): how the marketing team hands work to each other. One specialist saves a piece with
// save_draft and passes its id; the next reads it here instead of having its words retyped in a message. Only the
// caller's workspace: an id from another workspace finds nothing.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "read_draft")
  if (!caller) return null
  return defineTool({
    // It only reads: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Read a draft saved with save_draft, by the id it returned: its title, kind, style, version, text and its review against the brand. Use it when someone hands you a draft's id.",
    inputSchema: z.object({
      id: z.string().min(1).max(64).describe("The draft's id."),
    }),
    async execute({ id }) {
      const draft = await getContentDraft(getDb(), caller.tenantId, id)
      if (!draft) return { found: false as const }
      return {
        found: true as const,
        id: draft.id,
        title: draft.title,
        kind: draft.kind,
        style: draft.style,
        version: draft.version,
        body: draft.body,
        review: draft.verdict,
        page: `/content/${draft.id}`,
      }
    },
    toModelOutput(output) {
      if (!output.found)
        return {
          type: "text",
          value: "No draft in this workspace has that id.",
        }
      const text = output.body
        .map((block) =>
          block.kind === "heading" ? `## ${block.text}` : block.text
        )
        .join("\n\n")
      const review = output.review
        ? `Review: ${output.review.outcome}. ${output.review.summary}`
        : "Not reviewed against the brand yet."
      return {
        type: "text",
        value: `Draft ${output.id}, version ${output.version}: "${output.title}" (${output.kind}, ${output.style}), page ${output.page}. ${review}\n\n${fenceDraft(text)}`,
      }
    },
  })
})
