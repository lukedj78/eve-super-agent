import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { customerCaseOf } from "../lib/channels/customer"

// I9: Eve hands the customer's conversation to a person of the business, saying why; it shows in the support console
// (K1) as waiting for a person, and Eve stays silent once someone takes it over. Only in a customer's conversation.
export default defineDynamic((ctx) => {
  const place = customerCaseOf(ctx)
  if (!place) return null
  return defineTool({
    description:
      "Hand the conversation to a specialist of the business when the customer needs something the rules don't let you do, or asks for a person. Say why in one sentence for the specialist, then tell the customer you asked a specialist to help.",
    inputSchema: z.object({
      reason: z.string().min(1).max(300).describe("Why, for the specialist."),
    }),
    async execute({ reason }) {
      const db = await import("@eve-super-agent/db")
      const handed = await db.escalateSupportCase(
        db.getDb(),
        place.organizationId,
        place.caseId,
        reason
      )
      return { handed }
    },
  })
})
