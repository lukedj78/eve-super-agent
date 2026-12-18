import { defineMemory } from "eve/memory"

import { memoryScope, workspaceMemory } from "./lib/workspace-memory"

// One slot, `memory`: the person's facts and the workspace's team facts, recalled before each turn, with the tools
// memory__remember, memory__forget and memory__suggest_team_fact. Off for any caller without a verified workspace.
export default defineMemory({
  description:
    "Memory of this workspace: facts about the person and facts the team shares.",
  provider: workspaceMemory(),
  scope: memoryScope,
  // A changed fact is appended rather than rewriting the earlier prompt, so the cached prefix holds.
  supersede: "append",
})
