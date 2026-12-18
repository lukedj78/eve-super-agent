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
 * A model provider's key saved for a workspace (H3), sealed with `secrets.ts`: the plain key is never stored and never
 * read back to a page. The last check's outcome and time say whether it works. Read and written through
 * `providers.ts`, always with the tenant route auth verified.
 */
export const providerKey = pgTable(
  "provider_key",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    sealed: jsonb("sealed")
      .$type<{ nonce: string; data: string; tag: string }>()
      .notNull(),
    status: text("status")
      .$type<"working" | "rejected" | "unchecked">()
      .notNull()
      .default("unchecked"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    savedById: text("saved_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    savedByName: text("saved_by_name").notNull().default(""),
    savedAt: timestamp("saved_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.provider] }),
    check(
      "provider_key_status_check",
      sql`${table.status} in ('working', 'rejected', 'unchecked')`
    ),
  ]
)

/**
 * How the deployment reaches its models (T-21, T-22), one row: the provider the agent answers through and the ones it
 * passed over, with why (no key on the server, or the key was refused). Written by the agent when that changes, read
 * by the Model providers page (H3) for its notice. Names of providers only: never a key.
 */
export const modelProviderStatus = pgTable("model_provider_status", {
  id: text("id").primaryKey().default("deployment"),
  provider: text("provider"),
  skipped: jsonb("skipped")
    .$type<{ provider: string; reason: string }[]>()
    .default([])
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
})
