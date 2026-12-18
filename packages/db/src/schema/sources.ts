import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A system Eve reads company knowledge from (F6): a website or help centre by address, a Notion space through the
 * connection of the person who added it, or Slack channels of the workspace. Syncing it into the knowledge base is a
 * separate step; until then a source waits (`pending`). `audience` says who may see answers drawn from it.
 */
export const knowledgeSource = pgTable(
  "knowledge_source",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["website", "helpdesk", "notion", "drive", "channels"],
    }).notNull(),
    name: text("name").notNull(),
    /** The address, or the channels' names separated by spaces. */
    location: text("location").notNull(),
    audience: text("audience", { enum: ["everyone", "managers"] })
      .notNull()
      .default("everyone"),
    status: text("status", {
      enum: ["pending", "syncing", "synced", "error", "paused"],
    })
      .notNull()
      .default("pending"),
    items: integer("items"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    lastError: text("last_error"),
    addedBy: text("added_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("knowledge_source_org_idx").on(table.organizationId)]
)

/** A passage Eve quoted from a source in an answer (F6), written by the agent's retrieval tool (a separate step). */
export const sourceCitation = pgTable(
  "source_citation",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    sourceId: text("source_id")
      .notNull()
      .references(() => knowledgeSource.id, { onDelete: "cascade" }),
    quote: text("quote").notNull(),
    /** The place inside the source ("Refund policy, page 4"). */
    place: text("place").notNull().default(""),
    askedBy: text("asked_by").references(() => user.id, {
      onDelete: "set null",
    }),
    askedAt: timestamp("asked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("source_citation_org_idx").on(table.organizationId, table.askedAt),
  ]
)
