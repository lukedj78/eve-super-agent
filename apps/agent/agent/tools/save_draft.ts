import {
  getDb,
  recordContentDraft,
  reviseContentDraft,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { workspaceToolCaller } from "../lib/knowledge"

const block = z.object({
  kind: z.enum(["heading", "paragraph"]),
  text: z.string().min(1).max(4000),
})

const review = z.object({
  outcome: z.enum(["ready", "revise"]),
  summary: z.string().min(1).max(300),
  findings: z
    .array(
      z.object({
        rule: z.string().min(1).max(120).describe("The brand or style rule."),
        quote: z.string().min(1).max(300).describe("The words that break it."),
        fix: z.string().min(1).max(300),
        severity: z.enum(["high", "medium", "low"]),
      })
    )
    .max(20),
  passed: z
    .array(z.string().min(1).max(120))
    .max(20)
    .describe("The rules the piece meets."),
})

// A piece Eve writes from a chat (E8): a blog post, a newsletter, a social thread, on its own page with the review of it
// against the workspace's brand. A revision replaces the text and the review and counts as the next version. Eve sends
// it nowhere: sending it for approval or publishing it are other steps (E9).
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "save_draft")
  if (!caller) return null
  return defineTool({
    // It keeps Eve's own writing and sends it to no one: the rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Keep a piece of content you wrote (a blog post, a newsletter, a social thread, an announcement) on its own page, with your review of it against the brand (read_brand first): each rule it breaks, with the words and the fix, and the rules it meets. To revise a draft, call again with its id: that saves the next version. Give the person the page's link.",
    inputSchema: z.object({
      id: z
        .string()
        .max(64)
        .optional()
        .describe("The id an earlier call returned, to save a new version."),
      title: z.string().min(1).max(300),
      kind: z
        .string()
        .min(1)
        .max(60)
        .describe("What it is, like 'Blog post' or 'Newsletter'."),
      style: z
        .string()
        .min(1)
        .max(60)
        .describe("Its style, like 'Announcement' or 'How-to'."),
      body: z.array(block).min(1).max(80),
      review: review
        .nullable()
        .describe(
          "Your review against the brand; null when you could not review it."
        ),
    }),
    async execute(input) {
      const db = getDb()
      const verdict = input.review
      if (input.id) {
        const version = await reviseContentDraft(
          db,
          caller.tenantId,
          input.id,
          {
            title: input.title,
            body: input.body,
            verdict,
            reviewFailed: verdict === null,
          }
        )
        if (version === null)
          return { saved: false, reason: "No draft has that id." }
        return {
          saved: true,
          id: input.id,
          version,
          page: `/content/${input.id}`,
        }
      }
      const id = await recordContentDraft(db, caller.tenantId, {
        createdBy: caller.userId,
        title: input.title,
        kind: input.kind,
        style: input.style,
        body: input.body,
        verdict,
        reviewFailed: verdict === null,
      })
      return { saved: true, id, version: 1, page: `/content/${id}` }
    },
  })
})
