import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * What a tenant (workspace) chose for its agent: the model, an instruction of its own, the tools it turned off. One row
 * per tenant, absent until an owner or admin saves something; an absent row means the product defaults. The agent reads
 * it per request through `defineDynamic`, always keyed on the tenant that route auth verified, never on anything the
 * model or the person typed.
 */
export const tenantSettings = pgTable("tenant_settings", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  /** A model id from `TENANT_MODELS`; null: the default. */
  model: text("model"),
  /** Extra standing instruction for this tenant's agent, added after the product's own; null: none. */
  instructions: text("instructions"),
  /** Names of tools and connections this tenant switched off. */
  disabledTools: jsonb("disabled_tools")
    .$type<string[]>()
    .default([])
    .notNull(),
  /** Which provider does each job (H3): job → provider id; a job not listed uses the product's default. */
  modelRouting: jsonb("model_routing")
    .$type<Record<string, string>>()
    .default({})
    .notNull(),
  /** The optional modules (H2) an owner or admin turned on; every other optional module is off. */
  enabledModules: jsonb("enabled_modules")
    .$type<string[]>()
    .default([])
    .notNull(),
  updatedBy: text("updated_by").references(() => user.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})
