import { defineCapability } from "../lib/define.ts"

// The browser module (H2): off until an owner or admin turns it on for the workspace. Its tools go in `tools`, each with
// the approval action it is; its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "browser",
  instructions:
    "The Browser module is on: you may use your own browser for this workspace, with the identities, wallet and rules kept under Settings, Browser. Filling a form or signing in follows the approval policy.",
  evalTarget: 90,
  tools: {},
})
