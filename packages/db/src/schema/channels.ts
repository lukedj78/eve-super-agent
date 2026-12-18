import {
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A channel installed for a whole workspace (H7): Eve's app added to a Slack workspace, a Discord server, a GitHub
 * account or a Linear workspace, so people reach Eve there. One per kind and workspace. What the channel needs to act
 * (the bot token, the server or installation id) is sealed with `secrets.ts` and never read back to a page. Email,
 * texts and webhooks are not here: they come from the deployment's settings and from H9.
 */
export const workspaceChannel = pgTable(
  "workspace_channel",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["slack", "discord", "github", "linear"],
    }).notNull(),
    /** Where it is installed, as the service names it: the Slack workspace, the server, the account. */
    account: text("account").notNull().default(""),
    /**
     * The service's own id for where it is installed: the Slack team, the Discord server, the GitHub installation, the
     * Linear organization. The agent's channels find the workspace by it when the service calls; one workspace each.
     */
    externalId: text("external_id"),
    sealed: jsonb("sealed")
      .$type<{ nonce: string; data: string; tag: string }>()
      .notNull(),
    status: text("status", { enum: ["connected", "expired"] })
      .notNull()
      .default("connected"),
    installedBy: text("installed_by").references(() => user.id, {
      onDelete: "set null",
    }),
    installedAt: timestamp("installed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    /** When the service last answered for it. */
    checkedAt: timestamp("checked_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.kind] }),
    uniqueIndex("workspace_channel_external_idx").on(
      table.kind,
      table.externalId
    ),
  ]
)
