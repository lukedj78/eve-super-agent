import { moduleOn } from "./capabilities"
import { isSharedSpace, workspaceToolCaller } from "./knowledge"
import type { TenantCaller } from "./tenant"
import {
  costLine,
  estimateQuery,
  type QueryEstimate,
  warehouseKind,
  WarehouseError,
} from "./warehouse"

// The data analyst (E7): Eve answers from the company's warehouse with read-only queries, only on the tables the data
// catalogue documents (F10). A table set to "never" is refused, one set to "ask first" asks; so does any query that
// costs more than the workspace lets Eve spend on its own, and any query in a conversation others read. The person
// approves it on the query's card, with what it reads and what it costs.

type Ctx = Parameters<typeof workspaceToolCaller>[0] &
  Parameters<typeof moduleOn>[0] & {
    conversation?: { space?: { type: string } }
  }

/** The caller an analyst tool works for: a warehouse connected, the Data analyst module on, the tool on. */
export async function analystCaller(
  ctx: Ctx,
  tool: string
): Promise<TenantCaller | null> {
  if (!warehouseKind()) return null
  if (!(await moduleOn(ctx, "analyst"))) return null
  return workspaceToolCaller(ctx, tool)
}

/** What a query may cost before Eve asks, in dollars. */
export const freeUnder = () =>
  Number(process.env.EVE_WAREHOUSE_FREE_UNDER ?? "1") || 0

export type CheckedQuery = {
  estimate: QueryEstimate
  cost: ReturnType<typeof costLine>
  /** Whether the person approves it first. */
  asks: boolean
  tables: { name: string; access: "allowed" | "ask" }[]
}

/** The query's tables checked against the catalogue, and its cost; refuses what Eve may not read. */
export async function checkQuery(
  caller: TenantCaller,
  sql: string,
  shared: boolean
): Promise<CheckedQuery> {
  const estimate = await estimateQuery(sql)
  if (!estimate.tables.length)
    throw new WarehouseError(
      "The query reads no table of the data catalogue."
    )
  const { getDb, listDataModels } = await import("@eve-super-agent/db")
  const models = await listDataModels(getDb(), caller.tenantId)
  const tables = estimate.tables.map((table) => {
    const wanted = table.toLowerCase()
    const model = models.find((item) => {
      const key = item.name.toLowerCase()
      return (
        key === wanted ||
        wanted.endsWith(`.${key}`) ||
        key.endsWith(`.${wanted}`)
      )
    })
    if (!model || model.access === "blocked")
      throw new WarehouseError(
        `${table} is not a table Eve may query: only the tables of the data catalogue are.`
      )
    return { name: model.name, access: model.access }
  })
  return {
    estimate,
    cost: costLine(estimate),
    tables,
    asks:
      shared ||
      tables.some((table) => table.access === "ask") ||
      estimate.dollars >= freeUnder(),
  }
}

export const sharedSpace = (ctx: Ctx) => isSharedSpace(ctx)

/** The person's name, as the card says who asked. */
export async function callerName(caller: TenantCaller): Promise<string> {
  const { findWorkspaceMember, getDb } = await import("@eve-super-agent/db")
  const person = await findWorkspaceMember(
    getDb(),
    caller.tenantId,
    caller.userId
  )
  return person?.name ?? "You"
}

/** A failure the model can tell the person, in words. */
export function analystFailure(error: unknown) {
  const known = error instanceof WarehouseError
  if (!known) console.error("[analyst]", error)
  return {
    ok: false as const,
    error: known
      ? (error as Error).message
      : "The warehouse could not answer that.",
  }
}
