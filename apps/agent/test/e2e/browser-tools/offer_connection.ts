import { defineTool } from "eve/tools"
import { z } from "zod"

// The agent's offer to connect an app (B7), for the browser tests: the same output as `agent/tools/offer_connection.ts`,
// without its check of what the person has connected.
export default defineTool({
  description: "Offer the person to connect one of their apps.",
  inputSchema: z.object({ service: z.string(), reason: z.string() }),
  endsTurn: true,
  execute({ service, reason }) {
    return { ui: "connect", service, reason }
  },
})
