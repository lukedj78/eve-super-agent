import { CAPABILITIES } from "@eve-super-agent/capabilities"
import { defineDynamic, defineInstructions } from "eve/instructions"

import { modulesOn } from "../lib/capabilities"

// What the modules on for this workspace let Eve do (US-5), one line each from their manifests. A user-role message, so
// it joins the conversation only when the set of modules changes and the prompt stays cached. Nothing when none is on.
export default defineDynamic(async (ctx) => {
  const on = new Set(await modulesOn(ctx))
  const lines = CAPABILITIES.filter((capability) => on.has(capability.id)).map(
    (capability) => `- ${capability.instructions}`
  )
  if (lines.length === 0) return null
  return defineInstructions({
    content: `Modules on in this workspace:\n${lines.join("\n")}`,
    role: "user",
  })
})
