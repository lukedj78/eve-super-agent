import { defineAgent, defineDynamic } from "eve"

import { agentApproval } from "./lib/approval-policy"
import { tenantSettings } from "./lib/tenant-settings"
import { usageLimitReached } from "./lib/usage-limit"

export default defineAgent({
  // The model is the workspace's choice, from the allow-list in @eve-super-agent/db, through the Vercel AI Gateway.
  // A caller with no workspace, and a workspace that chose nothing, get the product default. The provider choice
  // (Anthropic key if present, else the Gateway, optionally OpenCode Go) is resolved here too, in task T-21.
  model: defineDynamic(async (ctx) => (await tenantSettings(ctx)).model),
  // eve hands the model bash, file tools and web_fetch unless told otherwise. This product never
  // declared a shell or a filesystem, so every default tool is off. Add one back only with a
  // comment saying why. The catalog tools (eve__search, eve__tool, eve__skill) stay.
  defaultTools: false,
  // The workspace's approval policy (H4, T-15) for the calls whose tool decides nothing itself: a connection's tools.
  // The agent's own tools each say which kind of action they are with `askFor` (lib/approval-policy.ts); eve keeps the
  // stricter of the two answers, so this can add a gate and never remove one.
  approval: agentApproval,
  // Past the product's usage limit a chat pauses and asks Continue or Stop (B2), instead of eve's default of 40M new
  // input tokens. Sessions that cannot ask (schedules, delegated runs) fail the next model call instead.
  limits: { sessionUsage: usageLimitReached },
})
