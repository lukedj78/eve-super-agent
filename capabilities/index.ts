import analyst from "./analyst/manifest.ts"
import browser from "./browser/manifest.ts"
import code from "./code/manifest.ts"
import type { Capability } from "./lib/define.ts"
import support from "./support/manifest.ts"
import voice from "./voice/manifest.ts"
import watches from "./watches/manifest.ts"

export {
  defineCapability,
  type Capability,
  type CapabilityTool,
  type ToolDefinition,
} from "./lib/define.ts"

// The manifest of this product (US-5): the modules it ships. A product that needs fewer leaves them out here; a new
// module is a folder beside these and one line in this list. Shipping a module is not turning it on: each stays off
// until an owner or admin turns it on for their workspace (H2).
export const CAPABILITIES: readonly Capability[] = [
  browser,
  code,
  watches,
  analyst,
  support,
  voice,
]
