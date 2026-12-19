import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { customerCaseOf } from "../lib/channels/customer"

// I9: an order of the customer Eve is talking to, with what it may do for it under the workspace's rules (K3). Only in
// a customer's conversation, only once the customer proved their email with a code (T27), and only for an order whose
// email is that one: an order of anyone else answers exactly like one that does not exist.
export default defineDynamic((ctx) => {
  const place = customerCaseOf(ctx)
  if (!place) return null
  return defineTool({
    description:
      "Look up the customer's order by its number, with what you may do for it under the business's rules: cancel, change the address, return, refund. Each answer is allowed, not-allowed (with the reason) or approval (a person must decide). Ask the customer for the number when you don't have it.",
    inputSchema: z.object({
      order: z
        .string()
        .min(1)
        .max(40)
        .describe("The order number, as the customer gave it."),
    }),
    // It only reads: the conversation's own order, with what the support rules allow.
    approval: askFor("read"),
    async execute({ order }) {
      const db = await import("@eve-super-agent/db")
      const facts = await db.customerCaseFacts(db.getDb(), place.caseId)
      if (!facts) return { found: false }
      // T27: an email anyone can type opens nothing. The customer proves it with a code first; their page offers it.
      if (!facts.emailVerified) {
        await db.askCustomerEmailCheck(db.getDb(), place.caseId)
        return {
          found: false,
          verify: true,
          note: "The customer has not confirmed their email yet. Tell them the chat now shows a box to get a code by email, and that you will look the order up once they type it there. Never ask for the code in the conversation.",
        }
      }
      const found = await db.customerOrder(
        db.getDb(),
        place.organizationId,
        facts.customerEmail,
        order
      )
      if (!found)
        return {
          found: false,
          note: "No order with this number for the email the customer gave. Ask them to check the number; never confirm whether it exists for someone else.",
        }
      // The conversation is now about this order: an update when it ships comes here (I9).
      await db.setCustomerCaseOrder(db.getDb(), place.caseId, found.number)
      return {
        found: true,
        number: found.number,
        items: found.items,
        status: found.status,
        total: (found.totalCents / 100).toFixed(2),
        placedAt: found.placedAt.toISOString(),
        shippedAt: found.shippedAt?.toISOString() ?? null,
        deliveredAt: found.deliveredAt?.toISOString() ?? null,
        rules: found.checks.map((check) => ({
          action: check.action,
          verdict: check.verdict,
          reason: check.reason,
        })),
      }
    },
  })
})
