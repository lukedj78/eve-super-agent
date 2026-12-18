import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * Skills and runbooks (F4): the procedures Eve follows for a kind of request, one row a skill per workspace and one
 * row a version. A version is never changed or overwritten: an edit adds one, a rollback points the skill at an
 * earlier one, and a version the agent wrote waits as `proposed` until someone reviews it. The page and, later, the
 * agent read and write them through `skills.ts`, always with the tenant that route auth verified.
 */
export const skill = pgTable(
  "skill",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** `active`: Eve follows it; `draft`: kept, not followed. */
    status: text("status")
      .$type<"active" | "draft">()
      .default("active")
      .notNull(),
    /** The version Eve follows. */
    currentVersion: integer("current_version").notNull(),
    /** How many times Eve has followed it (counted by the agent, later). */
    uses: integer("uses").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("skill_name_idx").on(
      table.organizationId,
      sql`lower(${table.name})`
    ),
    check("skill_status_check", sql`${table.status} in ('active', 'draft')`),
  ]
)

export const skillVersion = pgTable(
  "skill_version",
  {
    id: text("id").primaryKey(),
    /** Repeated from the skill so every read can be narrowed to the tenant on this table too. */
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    skillId: text("skill_id")
      .notNull()
      .references(() => skill.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    /** What it is for, in one sentence. */
    summary: text("summary").notNull(),
    /** When Eve reaches for it, in the person's words. */
    trigger: text("trigger").notNull(),
    steps: jsonb("steps").$type<string[]>().notNull(),
    /** What changed, as its author put it. */
    note: text("note").notNull(),
    /** `published`: part of the history; `proposed`: the agent's, waiting; `declined`: a proposal turned down. */
    state: text("state")
      .$type<"published" | "proposed" | "declined">()
      .default("published")
      .notNull(),
    /** The person who wrote it; null when the agent did, or that account was deleted. */
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    byAgent: boolean("by_agent").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("skill_version_idx").on(table.skillId, table.version),
    index("skill_version_org_idx").on(table.organizationId, table.skillId),
    check(
      "skill_version_state_check",
      sql`${table.state} in ('published', 'proposed', 'declined')`
    ),
  ]
)
