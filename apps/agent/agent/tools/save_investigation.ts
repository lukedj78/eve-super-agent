import {
  getDb,
  getInvestigation,
  recordInvestigation,
  updateInvestigation,
  type InvestigationRecord,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { workspaceToolCaller } from "../lib/knowledge"
import { chatChannelOf } from "../lib/usage"

const step = z.object({
  title: z.string().min(1).max(200),
  detail: z.string().max(200).optional(),
  status: z.enum(["done", "running", "error", "pending"]),
})

const evidence = z.object({
  source: z
    .string()
    .min(1)
    .max(120)
    .describe(
      "What you checked, like 'Sign-up service logs' or 'Deploy history'."
    ),
  kind: z.enum(["logs", "status", "dashboard", "analytics", "deploys"]),
  finding: z
    .string()
    .min(1)
    .max(300)
    .describe("What it showed, or why it did not answer."),
  state: z.enum(["supports", "rules-out", "no-answer"]),
})

// An investigation Eve runs from a chat (E6): "why did this happen?" answered with the evidence it checked, on a page
// the person can share. Eve saves it when it starts and again as the evidence comes in; the page shows when each source
// was checked, kept from the first time Eve reported it. The page is the workspace's, like the chat's files.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "save_investigation")
  if (!caller) return null
  return defineTool({
    // It keeps Eve's own findings and sends them to no one: the rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Keep an investigation you are running (why something happened, what broke) on its own page: the question, the steps, each source you checked and what it showed, and your conclusion. Save it when you start, with id empty, then again with the id it returned as the evidence comes in, and with status done once you conclude. Give the person the page's link.",
    inputSchema: z.object({
      id: z
        .string()
        .max(64)
        .optional()
        .describe(
          "The id an earlier call returned, to update that investigation."
        ),
      question: z.string().min(1).max(500),
      status: z.enum(["running", "done"]),
      planned: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("How many sources you mean to check."),
      steps: z.array(step).max(30).default([]),
      evidence: z.array(evidence).max(30).default([]),
      conclusion: z
        .object({
          text: z.string().min(1).max(600),
          confidence: z.enum(["high", "medium", "low"]),
          next: z
            .string()
            .min(1)
            .max(300)
            .describe("The one thing to do next."),
        })
        .optional()
        .describe("Only once you conclude."),
    }),
    async execute(input, toolCtx) {
      const db = getDb()
      const now = new Date().toISOString()
      if (input.id) {
        const found = await getInvestigation(db, caller.tenantId, input.id)
        if (!found)
          return { saved: false, reason: "No investigation has that id." }
        // A source keeps the time it was first reported with the same finding.
        const before = new Map(
          found.evidence.map((item) => [
            `${item.source}\n${item.finding}`,
            item.at,
          ])
        )
        const items: InvestigationRecord["evidence"] = input.evidence.map(
          (item) => ({
            ...item,
            at: before.get(`${item.source}\n${item.finding}`) ?? now,
          })
        )
        await updateInvestigation(db, caller.tenantId, input.id, {
          status: input.status,
          conclusion:
            input.status === "done" ? (input.conclusion ?? null) : null,
          evidence: items,
          steps: input.steps,
          ...(input.planned === undefined ? {} : { planned: input.planned }),
        })
        return { saved: true, id: input.id, page: `/investigate/${input.id}` }
      }
      const id = await recordInvestigation(db, caller.tenantId, {
        askedBy: caller.userId,
        question: input.question,
        place:
          chatChannelOf(toolCtx.session.auth.current?.attributes.channel) ??
          "web",
        status: input.status,
        conclusion: input.status === "done" ? (input.conclusion ?? null) : null,
        evidence: input.evidence.map((item) => ({ ...item, at: now })),
        steps: input.steps,
        planned: input.planned ?? null,
      })
      return { saved: true, id, page: `/investigate/${id}` }
    },
  })
})
