import { defineCapability } from "../lib/define.ts"

// The support module (H2): off until an owner or admin turns it on for the workspace. Its tools go in `tools`, each with
// the approval action it is; its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "support",
  instructions:
    "The Customer support module is on: you answer the business’s customers under its support rules, check what you may do for each order, and hand a conversation to a person when the rules say so.",
  needs: "slack",
  evalTarget: 85,
  tools: {},
})
