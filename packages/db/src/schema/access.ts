import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * Who can use Eve in a workspace (H8): what each role may do (ask and approve, ask only, nothing), whom Eve answers in
 * each channel, and people listed by name with their own rule. One row per workspace, absent until an owner or admin
 * changes something; anything absent means the defaults in `access.ts`. The agent reads it before it answers (a
 * separate step), always for the tenant route auth verified.
 */
export const accessPolicy = pgTable("access_policy", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  /** Role → level, only for the roles whose level was changed. */
  roles: jsonb("roles").$type<Record<string, string>>().default({}).notNull(),
  /** Channel → who Eve answers there, only for the channels changed. */
  channels: jsonb("channels")
    .$type<Record<string, string>>()
    .default({})
    .notNull(),
  /** Person (user id) → their own level, over their role's. */
  people: jsonb("people").$type<Record<string, string>>().default({}).notNull(),
  updatedBy: text("updated_by").references(() => user.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})
