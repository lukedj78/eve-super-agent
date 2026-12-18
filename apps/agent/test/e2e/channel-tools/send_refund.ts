import { defineTool } from "eve/tools"
import { always } from "eve/tools/approval"
import { z } from "zod"

// The channel tests' stand-in for work that waits for an approval (I2): its input carries what the approval shows (what
// Eve will do, the facts it checked, who may approve and until when). Nothing is refunded anywhere.
export default defineTool({
  description: "Refund an order, after a person's approval.",
  inputSchema: z
    .object({ order: z.string(), approval: z.record(z.string(), z.unknown()) })
    .passthrough(),
  approval: {
    request: always(),
    prompt: () => "Approve the refund?",
  },
  async execute({ order }, ctx) {
    return {
      refunded: order,
      by: ctx.session.auth.current?.principalId ?? null,
    }
  },
})
