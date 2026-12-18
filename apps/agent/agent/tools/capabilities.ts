import { defineDynamic } from "eve/tools"

import { capabilityTools } from "../lib/capabilities"

// The tools of the modules on for this workspace (US-5, T-19), from their manifests under capabilities/. A module that
// is off adds nothing; each tool is under the approval policy for its kind of action (lib/capabilities.ts).
export default defineDynamic((ctx) => capabilityTools(ctx))
