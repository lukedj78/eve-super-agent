import { defineAgent, defineDynamic } from "eve"

import { teamModel } from "./team-model"

// The marketing team (M-9, after template T18): a lead that routes and specialists that write, each a declared subagent
// with its own instructions and only the tools its job needs. A member's tools exist only for a person of a workspace
// (each one asks workspaceToolCaller), so outside a workspace a member can do nothing. Every send and every publication
// is a specialist's tool under the workspace's approval policy (H4), and the root agent's policy covers subagent calls
// too, so delegating never skips a yes.

/** One member of the team, offered to the parent with its description: the routing contract. */
export function teamMember(description: string) {
  return defineAgent({
    description,
    model: defineDynamic((ctx) => teamModel(ctx)),
    // Like the root agent: no shell, no files, no web fetch. A member has only the tools in its own folder.
    defaultTools: false,
  })
}
