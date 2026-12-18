import { defineCapability } from "../lib/define.ts"

// The analyst module (H2): off until an owner or admin turns it on for the workspace. Its tools go in `tools`, each with
// the approval action it is; its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "analyst",
  instructions:
    "The Data analyst module is on: you may answer questions from the tables documented in the data catalogue, with read-only queries, within each table’s access and the person’s data role.",
  evalTarget: 90,
  tools: {},
})
