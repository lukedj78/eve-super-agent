import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core"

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

/**
 * One of Eve's actions as the approval policy decided it (T-15): the rule and who may answer when the call was made,
 * kept so a request already waiting keeps the rule it was made under, and so the audit trail can say who approved it.
 * Keyed by the tool call; written by the agent's approval policy, read by its answer policy and its audit hook.
 */
export const approvalRequest = pgTable(
  "approval_request",
  {
    callId: text("call_id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Who asked: the person whose turn made the call. */
    requestedBy: text("requested_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sessionId: text("session_id").notNull(),
    toolName: text("tool_name").notNull(),
    action: text("action").notNull(),
    rule: text("rule").notNull(),
    answeredBy: text("answered_by").notNull(),
    /** The sentence the person was shown. */
    prompt: text("prompt").notNull().default(""),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    approvedBy: text("approved_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("approval_request_org_idx").on(table.organizationId, table.createdAt),
  ]
)
