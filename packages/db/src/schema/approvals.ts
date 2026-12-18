import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A workspace's approval policy (H4): what a new tool does until it has a rule, how long a request waits, who may
 * answer, and one rule per kind of action. One row per workspace, absent until an owner or admin changes something;
 * an absent row, or an action with no rule, means the product defaults in `approvals.ts`. The agent reads it when it is
 * about to act (that wiring is a separate step), always for the tenant route auth verified.
 */
export const approvalPolicy = pgTable("approval_policy", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  newTools: text("new_tools"),
  expiry: text("expiry"),
  answeredBy: text("answered_by"),
  /** Action → rule, only for the actions whose rule was changed. */
  rules: jsonb("rules").$type<Record<string, string>>().default({}).notNull(),
  updatedBy: text("updated_by").references(() => user.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})
