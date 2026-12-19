import { getDb, saveModelProviderStatus } from "@eve-super-agent/db"
import { defineTool } from "eve/tools"
import { z } from "zod"

// What the agent's provider check found (B11), for the browser tests: none of the deployment's providers can answer,
// or the Gateway can. The real check is agent/lib/models.ts, on its schedule and on each turn.
export default defineTool({
  description: "Set what the provider check found.",
  inputSchema: z.object({ provider: z.enum(["none", "gateway"]) }),
  async execute({ provider }) {
    await saveModelProviderStatus(getDb(), {
      provider: provider === "none" ? null : "gateway",
      skipped:
        provider === "none"
          ? [
              { provider: "anthropic", reason: "missing" },
              { provider: "gateway", reason: "missing" },
              { provider: "opencode-go", reason: "missing" },
            ]
          : [{ provider: "anthropic", reason: "missing" }],
    })
    return { provider }
  },
})
