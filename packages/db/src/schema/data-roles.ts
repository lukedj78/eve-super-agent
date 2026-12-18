import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A data role in a workspace (H12): for one person or one Slack channel, which of the workspace's data Eve may read
 * when it answers them: all of it, only their own records, or none. `subject` is the user id for a person and the
 * channel's name (with its #) for a channel. One row per subject and workspace. The agent checks it before every
 * query (a separate step), always for the tenant route auth verified.
 */
export const dataRole = pgTable(
  "data_role",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["person", "channel"] }).notNull(),
    subject: text("subject").notNull(),
    /** The role's name as the workspace says it: Finance, Support lead. */
    role: text("role").notNull(),
    /** Source → read | own | none; a source not listed is none. */
    access: jsonb("access")
      .$type<Record<string, string>>()
      .default({})
      .notNull(),
    updatedBy: text("updated_by").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("data_role_org_subject").on(
      table.organizationId,
      table.kind,
      table.subject
    ),
    index("data_role_org_idx").on(table.organizationId),
  ]
)
