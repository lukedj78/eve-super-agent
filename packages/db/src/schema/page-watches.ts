import { sql } from "drizzle-orm"
import { check, index, pgTable, text, timestamp } from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * Something Eve keeps an eye on for one person (E10): a price, a stock level, any change on a page, how often it looks
 * and what it saw last. The person sets one on the page or asks in the chat; the agent (a separate step) checks it on
 * its schedule, records what it saw and adds an alert when the condition is met. Not the Slack channels Eve watches for
 * alerts (H10, `watch.ts`).
 */
export const pageWatch = pgTable(
  "page_watch",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** What to watch, as the person wrote it: an address, or words. */
    what: text("what").notNull(),
    /** The host of the address it watches; null when `what` is not an address. */
    site: text("site"),
    kind: text("kind").$type<"price" | "stock" | "custom">().notNull(),
    /** When to tell the person, as they wrote it; empty: any change. */
    condition: text("condition").notNull().default(""),
    every: text("every").$type<"hour" | "6h" | "day">().notNull(),
    state: text("state")
      .$type<"active" | "triggered" | "paused" | "failing">()
      .notNull()
      .default("active"),
    /** What Eve saw on the last check; null before the first. */
    last: text("last"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    /** A digest of the page on the last check: a watch on any change compares the next one with it. */
    fingerprint: text("fingerprint"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("page_watch_person_idx").on(table.organizationId, table.userId),
    check(
      "page_watch_kind_check",
      sql`${table.kind} in ('price', 'stock', 'custom')`
    ),
    check(
      "page_watch_every_check",
      sql`${table.every} in ('hour', '6h', 'day')`
    ),
    check(
      "page_watch_state_check",
      sql`${table.state} in ('active', 'triggered', 'paused', 'failing')`
    ),
  ]
)

/** An alert a watch sent: the condition was met, or the page could not be reached. */
export const pageWatchAlert = pgTable(
  "page_watch_alert",
  {
    id: text("id").primaryKey(),
    watchId: text("watch_id")
      .notNull()
      .references(() => pageWatch.id, { onDelete: "cascade" }),
    detail: text("detail").notNull(),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("page_watch_alert_watch_idx").on(table.watchId, table.at)]
)
