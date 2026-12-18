import { defineCapability } from "../lib/define.ts"

// The voice module (H2): off until an owner or admin turns it on for the workspace. Its tools go in `tools`, each with
// the approval action it is; its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "voice",
  instructions:
    "The Voice module is on: people can talk to you in a voice call. Keep spoken answers short, and ask for a yes out loud before any action the approval policy asks about.",
  evalTarget: 85,
  tools: {},
})
