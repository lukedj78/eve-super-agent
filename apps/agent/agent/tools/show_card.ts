import { defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"

// A card in the reply (B9, B15): Eve draws figures it already has (from a tool, a document, the person's message) as a
// chart, a set of statistics, a text analysis or a task in progress, and the chat draws the card its `ui` names
// (apps/web/lib/chat/results.ts, which checks every field again). Nothing is read or sent; the card is only as true as
// the figures Eve puts in it, so the description asks for figures it was given, never invented ones.

const text = z.string().min(1).max(400)

const card = z.discriminatedUnion("ui", [
  z.object({
    ui: z.literal("chart"),
    title: text,
    period: text,
    total: z.object({ label: text, value: text, delta: text }),
    days: z
      .array(z.object({ label: text, value: z.number().min(0) }))
      .min(1)
      .max(14),
    rows: z
      .array(z.object({ product: text, sold: text, revenue: text }))
      .min(1)
      .max(50),
  }),
  z.object({
    ui: z.literal("statistics"),
    title: text,
    period: text,
    figures: z
      .array(
        z.object({
          label: text,
          value: text,
          delta: text,
          note: text,
          trend: z.enum(["up", "down", "flat"]),
          tone: z.enum(["positive", "negative", "neutral"]),
        })
      )
      .min(1)
      .max(8),
  }),
  z.object({
    ui: z.literal("text-analysis"),
    title: text,
    source: text,
    sentiment: text,
    intent: text,
    summary: text,
    confidence: z.number().min(0).max(1),
    phrases: z.array(text).min(1).max(12),
  }),
  z.object({
    ui: z.literal("task"),
    title: text,
    step: text,
    progress: z.number().min(0).max(100),
    details: z
      .array(z.object({ label: text, value: text }))
      .min(1)
      .max(12),
  }),
])

export default defineTool({
  // It only draws what Eve already has: the workspace's rule for reading decides (on its own by default).
  approval: askFor("read"),
  description:
    "Show figures you already have as a card in the chat: a chart of daily values with a table of rows, a set of statistics, an analysis of a text, or a task in progress. Use only figures you were given or read with another tool, never invented ones; for anything else, write the answer.",
  inputSchema: z.object({ card }),
  label: { start: () => "Drawing a card", complete: () => "Card drawn" },
  async execute({ card }) {
    return card
  },
  toModelOutput() {
    return { type: "text", value: "The card is shown in the chat." }
  },
})
