import {
  CAPABILITIES,
  type Capability,
  type ToolDefinition,
} from "@eve-super-agent/capabilities"
import {
  getDb,
  getEnabledModules,
  isOptionalModule,
  type OptionalModule,
} from "@eve-super-agent/db"
import type { DynamicContext } from "eve/tools"
import { defineDynamic, defineTool } from "eve/tools"

import { askFor } from "./approval-policy"
import { tenantCaller } from "./tenant"

// The modules (US-5, T-19): which of the product's modules are on for this turn, and their tools under the approval
// policy. A module is on only when the product ships it (capabilities/index.ts) and an owner or admin of the caller's
// workspace turned it on (H2). Everything else is off: no workspace, no database, a module the workspace never chose.

type WithMemo = Pick<DynamicContext, "memo" | "session" | "turn">

/** Modules turned on for the local stand-in only (`all`, or ids separated by commas): never read for a workspace. */
export function devModules(
  value = process.env.EVE_DEV_MODULES
): OptionalModule[] {
  if (!value) return []
  const shipped = CAPABILITIES.map((capability) => capability.id)
  if (value.trim() === "all") return shipped
  const asked = new Set(value.split(",").map((id) => id.trim()))
  return shipped.filter((id) => asked.has(id))
}

/** The modules on for this turn, in the product's order; read once per turn. */
export async function modulesOn(ctx: WithMemo): Promise<OptionalModule[]> {
  const caller = tenantCaller(ctx)
  if (!caller) return devModules()
  if (!process.env.DATABASE_URL) return []
  const enabled = await ctx.memo(
    ["modules", caller.tenantId, ctx.turn?.id ?? null],
    () => getEnabledModules(getDb(), caller.tenantId)
  )
  const shipped = new Set(CAPABILITIES.map((capability) => capability.id))
  return enabled.filter((id) => isOptionalModule(id) && shipped.has(id))
}

/** Whether one module is on for this turn. */
export async function moduleOn(
  ctx: WithMemo,
  id: OptionalModule
): Promise<boolean> {
  return (await modulesOn(ctx)).includes(id)
}

/** A module's tools as the agent offers them: each under the workspace's rule for its kind of action. */
export function mountTools(
  capability: Capability
): Record<string, ToolDefinition> {
  return Object.fromEntries(
    Object.entries(capability.tools).map(([name, tool]) => [
      name,
      defineTool({
        ...(tool.definition as Parameters<typeof defineTool>[0]),
        approval: askFor(
          tool.action,
          tool.prompt ? ({ input }) => tool.prompt!(input) : undefined
        ),
      } as Parameters<typeof defineTool>[0]),
    ])
  )
}

/** The tools of every module on for this turn, or null when none is. */
export async function capabilityTools(
  ctx: WithMemo,
  capabilities: readonly Capability[] = CAPABILITIES
): Promise<Record<string, ToolDefinition> | null> {
  const on = new Set(await modulesOn(ctx))
  const tools = Object.assign(
    {},
    ...capabilities
      .filter((capability) => on.has(capability.id))
      .map(mountTools)
  ) as Record<string, ToolDefinition>
  return Object.keys(tools).length > 0 ? tools : null
}

/**
 * For a module's tool that has to stay a file of its own under agent/tools (a workflow tool): offered only while its
 * module is on. Prefer listing the tool in the module's manifest.
 */
export function whenModule(id: OptionalModule, tool: ToolDefinition) {
  return defineDynamic(async (ctx) => ((await moduleOn(ctx, id)) ? tool : null))
}
