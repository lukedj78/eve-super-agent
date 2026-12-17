import { defineDynamic, defineInstructions } from "eve/instructions"

import { tenantSettings } from "../lib/tenant-settings"

// The workspace's own standing instruction, after the product's (instructions.md). A user-role message, so it joins the
// conversation only when its text changes and the prompt stays cached. It is written by an owner or admin of the
// workspace, so it cannot widen what the agent may do: tools and approvals are decided in code, not here.
export default defineDynamic(async (ctx) => {
  const { instructions } = await tenantSettings(ctx)
  if (!instructions) return null
  return defineInstructions({
    content: `Instruction from this workspace's administrators:\n\n${instructions}`,
    role: "user",
  })
})
