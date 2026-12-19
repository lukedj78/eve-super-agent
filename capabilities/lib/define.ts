import {
  type ApprovalActionId,
  isApprovalAction,
  isOptionalModule,
  type OptionalModule,
} from "@eve-super-agent/db"
import type { DynamicToolEntry } from "eve/tools"

// The shape of a module's manifest (US-5, T-19). A module is one folder under capabilities/: its manifest, its tools and
// its evals. Every module is off until an owner or admin turns it on for the workspace (H2); a module that is off adds
// no tool and no instruction. Each tool names the kind of action it is (a row of the approval policy, H4), so the agent
// puts it under the workspace's rule when it mounts it: a module cannot ship a tool that skips approval.

/** A tool as `defineTool` returns it (what eve needs of it to offer it). */
export type ToolDefinition = DynamicToolEntry

export type CapabilityTool = {
  /** The kind of action the tool is, from the approval policy: decides whether it runs, asks or is blocked. */
  action: ApprovalActionId
  /** The sentence a person approves, written from the call's input. Without it, the action's own question. */
  prompt?: (input: Record<string, unknown>) => string
  definition: ToolDefinition
}

export type Capability = {
  id: OptionalModule
  /** What the module lets Eve do, in one line: told to the model while the module is on. */
  instructions: string
  /** The channel the module needs before it can work (H2 says so). */
  needs?: "github" | "slack"
  /** Pass rate the module's evals must hold before a release (H11), in percent. */
  evalTarget: number
  /** The module's tools, each named `<module id>_<what it does>`. */
  tools: Record<string, CapabilityTool>
}

const TOOL_NAME = /^[a-z][a-z0-9_]{0,63}$/

/** Checks a manifest when it loads, so a bad one fails the build and the tests, not a person's turn. */
export function defineCapability<const T extends Capability>(capability: T): T {
  if (!isOptionalModule(capability.id))
    throw new Error(`Unknown module: ${String(capability.id)}`)
  if (!capability.instructions.trim())
    throw new Error(`${capability.id}: the manifest needs its instructions`)
  if (
    !Number.isInteger(capability.evalTarget) ||
    capability.evalTarget < 0 ||
    capability.evalTarget > 100
  )
    throw new Error(`${capability.id}: evalTarget is a percent`)
  for (const [name, tool] of Object.entries(capability.tools)) {
    if (!TOOL_NAME.test(name) || !name.startsWith(`${capability.id}_`))
      throw new Error(
        `${capability.id}: tool "${name}" must be named ${capability.id}_<something>, in lower case`
      )
    if (!isApprovalAction(tool.action))
      throw new Error(`${capability.id}: tool "${name}" needs its action`)
  }
  return capability
}
