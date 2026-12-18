import { sql } from "drizzle-orm"
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * Ongoing work (F11): the pieces of work that span many chats and what Eve remembers of each, for one person in one
 * workspace (the chats are theirs). The agent writes them as it works; the person reads them, opens the chats and
 * makes Eve forget one. Read and written through `workstreams.ts`, always with the tenant route auth verified.
 */
export const workstream = pgTable(
  "workstream",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    status: text("status")
      .$type<"active" | "waiting" | "paused" | "done">()
      .notNull(),
    /** Where it stands, in a sentence or two. */
    summary: text("summary").notNull(),
    nextStep: text("next_step"),
    /** The chats it spans, newest first, by the agent's chat id. */
    chatIds: jsonb("chat_ids").$type<string[]>().default([]).notNull(),
    touchedAt: timestamp("touched_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("workstream_owner_idx").on(
      table.organizationId,
      table.userId,
      table.touchedAt
    ),
    check(
      "workstream_status_check",
      sql`${table.status} in ('active', 'waiting', 'paused', 'done')`
    ),
  ]
)
