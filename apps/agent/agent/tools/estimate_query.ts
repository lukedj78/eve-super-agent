import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  analystCaller,
  analystFailure,
  callerName,
  checkQuery,
  sharedSpace,
} from "../lib/analyst"
import { askFor } from "../lib/approval-policy"

// Before a query on the company's data (E7): which tables it reads, what it costs and whether the person approves it
// first. Nothing runs here: the warehouse only plans it. Its answer is what run_query takes, field for field.
export default defineDynamic(async (ctx) => {
  const caller = await analystCaller(ctx, "estimate_query")
  if (!caller) return null
  const shared = sharedSpace(ctx)
  return defineTool({
    approval: askFor("read"),
    description:
      "Plan a read-only SQL query on the company's warehouse without running it: the tables it reads (only those of the data catalogue), what it costs, and whether the person must approve it. Read the data catalogue first. Then call run_query with the fields this returns.",
    inputSchema: z.object({
      sql: z.string().min(8).max(4000),
      description: z
        .string()
        .min(3)
        .max(200)
        .describe(
          "What the query reads, in one sentence for the person, like 'It reads every signup of the last six weeks.'"
        ),
    }),
    async execute({ sql, description }) {
      try {
        const checked = await checkQuery(caller, sql, shared)
        return {
          ok: true as const,
          ui: "query-cost" as const,
          askedBy: await callerName(caller),
          description,
          sql: sql.trim(),
          cost: checked.cost,
          tables: checked.tables,
          approval: checked.asks ? "asks first" : "runs on its own",
        }
      } catch (error) {
        return analystFailure(error)
      }
    },
    toModelOutput(output) {
      if (!output.ok) return { type: "text", value: output.error }
      const { tables, approval, ...fields } = output
      const run = Object.fromEntries(
        Object.entries(fields).filter(([key]) => key !== "ok")
      )
      return {
        type: "text",
        value: `Reads ${tables.map((table) => table.name).join(", ")}; ${fields.cost.estimate}, ${fields.cost.rows}, ${fields.cost.time}; it ${approval}. To run it, call run_query with exactly: ${JSON.stringify(run)}`,
      }
    },
  })
})
