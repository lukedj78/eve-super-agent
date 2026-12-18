import { sql } from "drizzle-orm"
import {
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization } from "./auth.ts"

/**
 * A check of the workspace's service (E12): whether Eve's service answered its health address, and how fast. The page
 * checks when the last check is older than five minutes; the agent's schedule (a separate step) checks in between.
 */
export const serviceCheck = pgTable(
  "service_check",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
    /** Null when it did not answer. */
    latencyMs: integer("latency_ms"),
    result: text("result").$type<"ok" | "slow" | "failed">().notNull(),
  },
  (table) => [
    index("service_check_org_at_idx").on(table.organizationId, table.at),
    check(
      "service_check_result_check",
      sql`${table.result} in ('ok', 'slow', 'failed')`
    ),
  ]
)

/** How many calls the workspace's API answered on a day (UTC), for the page's figure. */
export const apiRequestDay = pgTable(
  "api_request_day",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.day] })]
)
