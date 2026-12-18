import {
  boolean,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A person's agent number (G6), in one workspace: the phone number they text or call to reach Eve, taken from the
 * numbers the deployment's messaging provider owns. A person without a number yet keeps a row with `number` empty
 * and the time they asked, so the next free number goes to whoever asked first. A number belongs to one person in the
 * whole deployment: the unique index makes two people taking the same number at once fail for one of them.
 */
export const agentNumber = pgTable(
  "agent_number",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** E.164 (`+12025550188`), or null while the person waits for a free one. */
    number: text("number"),
    texts: boolean("texts").notNull().default(true),
    calls: boolean("calls").notNull().default(false),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.userId] }),
    uniqueIndex("agent_number_number_idx").on(table.number),
  ]
)
