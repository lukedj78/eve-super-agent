import { defineCapability } from "../lib/define.ts"

// The code module (H2): off until an owner or admin turns it on for the workspace. Its tools go in `tools`, each with
// the approval action it is; its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "code",
  instructions:
    "The Coding module is on: you may work on this workspace’s GitHub repositories in a sandbox, run their checks and open pull requests. Read the repository notes first; opening and merging a pull request follow the approval policy.",
  needs: "github",
  evalTarget: 90,
  tools: {},
})
