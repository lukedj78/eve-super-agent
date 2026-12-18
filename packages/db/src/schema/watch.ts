import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A Slack channel Eve watches for alerts in a workspace (H10), with how far it may go there: read only, draft replies
 * for a person to approve, or reply on its own; `off` keeps the channel listed without watching it. One row per channel
 * name and workspace. The agent reads it when a message arrives (a separate step).
 */
export const watchedChannel = pgTable(
  "watched_channel",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    purpose: text("purpose").notNull().default(""),
    mode: text("mode", { enum: ["off", "watch", "draft", "reply"] })
      .notNull()
      .default("watch"),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("watched_channel_org_name").on(
      table.organizationId,
      table.name
    ),
    index("watched_channel_org_idx").on(table.organizationId),
  ]
)

/** What Eve does by default when an alert fires (H10): one row per workspace, absent until someone changes it. */
export const watchSettings = pgTable("watch_settings", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  onAlert: text("on_alert"),
  collect: jsonb("collect").$type<string[]>(),
  quietFrom: text("quiet_from"),
  quietTo: text("quiet_to"),
  closeOnResolve: boolean("close_on_resolve"),
  updatedBy: text("updated_by").references(() => user.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})
