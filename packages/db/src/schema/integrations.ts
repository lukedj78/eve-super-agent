import { sql } from "drizzle-orm"
import {
  check,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A service a person connected for Eve in one workspace (G2): Gmail, Calendar, Contacts, GitHub, Slack, Linear,
 * Notion. Private to the person. The service's tokens are sealed with `secrets.ts` and never read back to a page; the
 * account says where it is connected, the status whether the last use or test worked. Read and written through
 * `integrations.ts`, always with the tenant route auth verified; the agent's tools use it in a separate step.
 */
export const integration = pgTable(
  "integration",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    service: text("service").notNull(),
    /** The account, mailbox or workspace on the service's side, as the service names it. */
    account: text("account").notNull().default(""),
    sealed: jsonb("sealed")
      .$type<{ nonce: string; data: string; tag: string }>()
      .notNull(),
    status: text("status")
      .$type<"connected" | "attention">()
      .notNull()
      .default("connected"),
    /** When the service last answered with these tokens. */
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    connectedAt: timestamp("connected_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.organizationId, table.userId, table.service],
    }),
    check(
      "integration_status_check",
      sql`${table.status} in ('connected', 'attention')`
    ),
  ]
)
