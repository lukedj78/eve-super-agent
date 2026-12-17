import { defineAgent, defineDynamic } from "eve"

import { tenantSettings } from "./lib/tenant-settings"

export default defineAgent({
  // The model is the workspace's choice, from the allow-list in @eve-super-agent/db, through the Vercel AI Gateway.
  // A caller with no workspace, and a workspace that chose nothing, get the product default. The provider choice
  // (Anthropic key if present, else the Gateway, optionally OpenCode Go) is resolved here too, in task T-21.
  model: defineDynamic(async (ctx) => (await tenantSettings(ctx)).model),
  // eve hands the model bash, file tools and web_fetch unless told otherwise. This product never
  // declared a shell or a filesystem, so every default tool is off. Add one back only with a
  // comment saying why. The catalog tools (eve__search, eve__tool, eve__skill) stay.
  defaultTools: false,
})
