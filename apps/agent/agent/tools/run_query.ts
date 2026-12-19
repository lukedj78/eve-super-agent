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
import {
  answerOf,
  dollars,
  dollarsOf,
  runQuery,
  WarehouseError,
} from "../lib/warehouse"

// A query on the company's data (E7), as the chat's analyst card: the person sees who asked, the SQL and what it costs,
// and approves it there when it asks first (a table set to "ask first", a cost over what Eve spends on its own, or a
// conversation others read). It runs read-only, never above the cost approved, and comes back as a chart and the table
// behind it.
export default defineDynamic(async (ctx) => {
  const caller = await analystCaller(ctx, "run_query")
  if (!caller) return null
  const shared = sharedSpace(ctx)
  return defineTool({
    // A query that asks first goes to the person under the workspace's rule for spending; one cheap enough on tables Eve
    // may read freely runs under the rule for reading (on its own by default).
    approval: askFor(
      "spend",
      ({ input }) =>
        `Let Eve run this query for ${(input as { cost?: { estimate?: string } }).cost?.estimate ?? "its cost"}?`,
      {
        readsOnly: async (input) =>
          !(
            await checkQuery(
              caller,
              String((input as { sql?: unknown }).sql ?? ""),
              shared
            )
          ).asks,
      }
    ),
    description:
      "Run a read-only SQL query on the company's warehouse and answer with its chart and table. Call estimate_query first and pass the fields it returned, unchanged; add a chart title and a one-line description of what the bars show.",
    inputSchema: z.object({
      ui: z
        .literal("query-cost")
        .describe('Always "query-cost": the chat shows the call as the query card.'),
      askedBy: z.string().min(1).max(120),
      description: z.string().min(3).max(200).optional(),
      sql: z.string().min(8).max(4000),
      cost: z.object({
        estimate: z.string().min(1).max(40),
        rows: z.string().min(1).max(40),
        time: z.string().min(1).max(40),
      }),
      chart: z
        .object({
          title: z.string().min(1).max(80),
          description: z.string().min(1).max(160),
        })
        .optional(),
    }),
    async execute(input) {
      try {
        if (input.askedBy !== (await callerName(caller)))
          throw new WarehouseError(
            "Pass the fields estimate_query returned, unchanged."
          )
        const checked = await checkQuery(caller, input.sql, shared)
        const approved = dollarsOf(input.cost.estimate)
        if (checked.estimate.dollars > approved * 1.25 + 0.01)
          throw new WarehouseError(
            `The query now costs ${checked.cost.estimate}, more than the ${input.cost.estimate} on its card: estimate it again.`
          )
        const result = await runQuery(
          input.sql,
          Math.max(approved, checked.estimate.dollars) * 1.25 + 0.01
        )
        const answer = answerOf(result)
        return {
          ok: true as const,
          ui: "analyst-answer" as const,
          askedBy: input.askedBy,
          sql: input.sql,
          cost: { ...input.cost, charged: dollars(result.dollars) },
          chart: {
            title: input.chart?.title ?? "Result",
            description:
              input.chart?.description ?? `${result.rows.length} rows`,
            bars: answer.bars,
          },
          table: { head: answer.head, rows: answer.rows },
          rows: result.rows.length,
        }
      } catch (error) {
        const failure = analystFailure(error)
        // The card shows the call as failed, with the reason.
        throw new WarehouseError(failure.error)
      }
    },
    toModelOutput(output) {
      return {
        type: "text",
        value: `${output.rows} rows. Columns: ${output.table.head.join(", ")}. First rows: ${JSON.stringify(output.table.rows.slice(0, 20))}. The person sees the chart and the table on the card: answer in a sentence or two with the number that matters.`,
      }
    },
  })
})
