import { defineCapability } from "../lib/define.ts"

// The code module (H2): off until an owner or admin turns it on for the workspace. Its tools live with the agent
// (apps/agent/agent/tools/code_*.ts), offered only when this module is on and a code sandbox and Eve's GitHub App are
// set up, each under the approval policy; its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "code",
  instructions:
    "The Coding module is on: you may work on this workspace’s GitHub repositories in a sandbox (code_start), run their checks (code_check) and open draft pull requests (code_open_pr), and move the factory's runs station by station (factory_station). Read the repository notes first; starting a task and opening a pull request follow the approval policy, and you never merge.",
  needs: "github",
  evalTarget: 90,
  tools: {},
})
