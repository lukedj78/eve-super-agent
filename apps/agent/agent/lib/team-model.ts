import type { DynamicModelContext } from "eve/models"

import { modelFor } from "./models"
import { tenantSettings } from "./tenant-settings"

// The model a team member answers with (M-9): the workspace's chat model, reached the same way as the root agent's
// (agent.ts): its own key when it sent chat there, else the server's providers in order. One file, so the tests can put
// a scripted model in its place, as they do for agent.ts, and nothing they run is paid.
export async function teamModel(ctx: DynamicModelContext) {
  return modelFor(ctx, "chat", (await tenantSettings(ctx)).model)
}
