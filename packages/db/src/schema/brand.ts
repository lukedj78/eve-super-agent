import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * Brand context (F8): the one document Eve reads before it writes anything in the workspace's name, one row a
 * version. A version is never changed: an edit or a restore adds one, and the latest published is the one Eve reads.
 * A change the agent proposes waits as `proposed`, with no number, until an owner or admin approves it (then it takes
 * the next number) or declines it. Read and written through `brand.ts`, always with the tenant route auth verified.
 */
export const brandVersion = pgTable(
  "brand_version",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Null while proposed or declined. */
    version: integer("version"),
    sections: jsonb("sections")
      .$type<{ id: string; body: string }[]>()
      .notNull(),
    /** What changed, as the author said it. */
    note: text("note").notNull(),
    state: text("state")
      .$type<"published" | "proposed" | "declined">()
      .notNull(),
    /** A restore: the version it brought back. */
    restoredFrom: integer("restored_from"),
    /** Why the agent proposes it. */
    reason: text("reason"),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    byAgent: boolean("by_agent").default(false).notNull(),
    /** Who approved the agent's proposal. */
    approvedById: text("approved_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("brand_version_number_idx").on(
      table.organizationId,
      table.version
    ),
    index("brand_version_state_idx").on(table.organizationId, table.state),
    check(
      "brand_version_state_check",
      sql`${table.state} in ('published', 'proposed', 'declined')`
    ),
  ]
)
