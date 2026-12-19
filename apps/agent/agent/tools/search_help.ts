import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { customerCaseOf } from "../lib/channels/customer"
import { fenceKnowledge } from "../lib/knowledge"

// C-14: in a customer's conversation, Eve answers questions about the business's rules from the help articles the
// admin chose on the support settings (K3), and names the article it used. Only that folder, only documents every
// member may open; offered only once a folder is chosen. When nothing answers, Eve does not guess: she hands over.
export default defineDynamic(async (ctx) => {
  const place = customerCaseOf(ctx)
  if (!place || !process.env.DATABASE_URL) return null
  const offered = await ctx.memo(
    ["customer-help", place.organizationId],
    async () => {
      const db = await import("@eve-super-agent/db")
      return db.hasCustomerHelp(db.getDb(), place.organizationId)
    }
  )
  if (!offered) return null
  return defineTool({
    description:
      "Search the business's help articles for a customer's question about its rules: shipping, returns, refunds, opening hours, warranty. Answer only from the passages and name the article you used, like [1] Returns. When nothing answers the question, never guess: say you don't know and call hand_to_specialist.",
    // It only reads what the business published for its customers.
    approval: askFor("read"),
    inputSchema: z.object({
      question: z
        .string()
        .min(2)
        .max(500)
        .describe("The question, in the words an article would use."),
    }),
    async execute({ question }) {
      const db = await import("@eve-super-agent/db")
      const passages =
        (await db.searchCustomerHelp(
          db.getDb(),
          place.organizationId,
          question,
          db.embeddingsFromEnv()
        )) ?? []
      return {
        found: passages.length,
        articles: passages.map((p, i) => ({
          n: i + 1,
          title: p.documentTitle,
        })),
        passages: passages
          .map((p, i) => `[${i + 1}] ${p.documentTitle}\n${p.content}`)
          .join("\n\n"),
      }
    },
    toModelOutput(output) {
      if (output.found === 0)
        return {
          type: "text",
          value:
            "No help article answers this. Do not guess the business's rules: tell the customer you will ask a specialist, and call hand_to_specialist.",
        }
      return { type: "text", value: fenceKnowledge(output.passages) }
    },
  })
})
