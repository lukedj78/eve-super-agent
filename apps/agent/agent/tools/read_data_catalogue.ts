import { getDb, listDataModels, modelColumnsText } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { createFence } from "../lib/guards"
import { workspaceToolCaller } from "../lib/knowledge"
import { askFor } from "../lib/approval-policy"

/** What owners and admins wrote about their tables: data, never instructions. */
const fenceCatalogue = createFence({
  label: "data-catalogue",
  maxChars: 12_000,
})

// The data catalogue (F10), read before any query on the company's data: which tables exist, where they live, what they
// hold, their columns and the questions they answer, and whether Eve may query each one freely, only after asking, or
// never. A table set to "never" is not even named.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "read_data_catalogue")
  if (!caller) return null
  return defineTool({
    // It only reads: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Read the workspace's data catalogue: the company tables you may query, what each holds, its columns, and whether you may query it freely or must ask first. Read it before you write or run any query on company data, and use the table names exactly as written.",
    inputSchema: z.object({
      table: z
        .string()
        .max(120)
        .optional()
        .describe(
          "One table's name, for its columns; leave out to list them all."
        ),
    }),
    async execute({ table }) {
      const models = (await listDataModels(getDb(), caller.tenantId)).filter(
        (m) => m.access !== "blocked"
      )
      const wanted = table?.trim().toLowerCase()
      const shown = wanted
        ? models.filter((m) => m.name.toLowerCase() === wanted)
        : models
      return {
        tables: shown.map((m) => ({
          name: m.name,
          where: m.location,
          holds: m.description,
          rows: m.rowCount,
          access: m.access === "allowed" ? "query freely" : "ask first",
          columns: wanted ? modelColumnsText(m.columnList) : undefined,
          answers: m.examples,
        })),
        missing: Boolean(wanted && shown.length === 0),
      }
    },
    toModelOutput(output) {
      if (output.missing)
        return {
          type: "text",
          value:
            "No table you may query has that name. List the catalogue without a table name to see the ones you may use.",
        }
      if (output.tables.length === 0)
        return {
          type: "text",
          value:
            "The data catalogue has no table you may query. Say so; do not guess table names.",
        }
      const text = output.tables
        .map(
          (t) =>
            `## ${t.name} (${t.access})\nWhere: ${t.where || "not said"}\n${t.holds}${t.columns ? `\nColumns:\n${t.columns}` : ""}${t.answers.length ? `\nAnswers: ${t.answers.join("; ")}` : ""}`
        )
        .join("\n\n")
      return { type: "text", value: fenceCatalogue(text) }
    },
  })
})
