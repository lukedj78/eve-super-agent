import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/** One documented column of a data model: its name, its type and what it means. */
export type DataModelColumn = {
  name: string
  type: string
  description: string
}

/**
 * A table of the company's data documented for Eve (F10): what it holds, where it lives, its columns, the questions it
 * answers, and whether Eve may query it freely, only after asking, or never. One row per model and workspace. Querying
 * it and learning its size are the agent's part (a separate step), so the row count stays empty until then.
 */
export const dataModel = pgTable(
  "data_model",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** The name in lower case, so `Orders` and `orders` are one model. */
    key: text("key").notNull(),
    description: text("description").notNull().default(""),
    /** Where it lives, as people say it: "Warehouse › analytics". */
    location: text("location").notNull().default(""),
    access: text("access", { enum: ["allowed", "ask", "blocked"] })
      .notNull()
      .default("ask"),
    columns: jsonb("columns").$type<DataModelColumn[]>().default([]).notNull(),
    examples: jsonb("examples").$type<string[]>().default([]).notNull(),
    rowCount: integer("row_count"),
    addedBy: text("added_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("data_model_org_key").on(table.organizationId, table.key),
  ]
)
