import { defineCapability } from "../lib/define.ts"

// The watches module (H2): off until an owner or admin turns it on for the workspace. Its tools go in `tools`, each with
// the approval action it is; its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "watches",
  instructions:
    "The Watches module is on: you read the Slack channels this workspace watches for alerts and follow their runbooks, within the reach set for each channel, and keep the page watches people asked for.",
  evalTarget: 85,
  tools: {},
})
