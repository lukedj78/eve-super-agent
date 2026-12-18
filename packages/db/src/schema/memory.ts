import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * What Eve remembers (US-4, T-17): facts about a person, and facts the whole team (or one channel) shares. Every row
 * belongs to one workspace; a person's facts belong to that person in that workspace, so the same person in another
 * workspace starts with none of them. The page (F1, F2, F3) and, later, the agent's recall read and write it through
 * `memory.ts`, always with the tenant and the person that route auth verified.
 *
 * Team facts the agent heard in a channel wait as `suggested` until an owner or admin keeps them.
 */
export const memory = pgTable(
  "memory",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** `person` (about `userId`) or `team` (for everyone in the workspace, or in `channel`). */
    scope: text("scope").$type<"person" | "team">().notNull(),
    /** The person a personal fact is about; null for team facts. */
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    /** A team fact for one channel only ("#support"); null: the whole workspace. */
    channel: text("channel"),
    /** A personal fact's kind: preferences, people, projects, work. Null for team facts. */
    category: text("category").$type<
      "preferences" | "people" | "projects" | "work"
    >(),
    text: text("text").notNull(),
    /** Where it came from: a chat (`sourceLabel` is its title), an import, typed by a person, or heard by the agent. */
    source: text("source")
      .$type<"chat" | "import" | "you" | "agent">()
      .notNull(),
    sourceLabel: text("source_label"),
    /** `active`, or `suggested` while a team fact the agent heard waits for an admin. */
    status: text("status")
      .$type<"active" | "suggested">()
      .default("active")
      .notNull(),
    /** The person who wrote it; null when the agent did, or that account was deleted. */
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("memory_person_idx").on(table.organizationId, table.userId),
    index("memory_team_idx").on(
      table.organizationId,
      table.scope,
      table.status
    ),
    check("memory_scope_check", sql`${table.scope} in ('person', 'team')`),
    check(
      "memory_owner_check",
      sql`(${table.scope} = 'person' and ${table.userId} is not null and ${table.category} is not null and ${table.channel} is null) or (${table.scope} = 'team' and ${table.userId} is null and ${table.category} is null)`
    ),
    check(
      "memory_category_check",
      sql`${table.category} is null or ${table.category} in ('preferences', 'people', 'projects', 'work')`
    ),
    check(
      "memory_source_check",
      sql`${table.source} in ('chat', 'import', 'you', 'agent')`
    ),
    check(
      "memory_status_check",
      sql`${table.status} in ('active', 'suggested')`
    ),
  ]
)

/** How Eve saves what it learns about a person, per workspace: on its own, and whether it asks first. */
export const memorySettings = pgTable(
  "memory_settings",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    save: boolean("save").default(true).notNull(),
    askFirst: boolean("ask_first").default(false).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.userId] })]
)
