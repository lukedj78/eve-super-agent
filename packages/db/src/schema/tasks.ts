import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  date,
  index,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * The workspace's task list (E1): one list shared by its people and its agent. The page and the agent's tools (T16) read
 * and write it through the same functions in `tasks.ts`, which take the tenant that route auth verified and narrow every
 * query to it; a row never leaves its workspace.
 *
 * Who a task is for and who added it are either a person or the agent, never both: the agent has no user row, so it is
 * a flag beside a null person.
 */
export const task = pgTable(
  "task",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** Longer words the agent or a person kept with the task; null: none. */
    notes: text("notes"),
    /** `open` or `done`. Overdue is not stored: it is an open task whose day has passed where the reader is. */
    status: text("status").$type<"open" | "done">().default("open").notNull(),
    /** The day it is due, with no time and no zone ("2026-12-19"); null: no date. */
    dueOn: date("due_on", { mode: "string" }),
    /** The person it is for; null when it is for the agent, for nobody, or that person's account was deleted. */
    assigneeId: text("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    /** It is for the agent. */
    assignedToAgent: boolean("assigned_to_agent").default(false).notNull(),
    /** The person who added it; null when the agent did, or that account was deleted. */
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    /** The agent added it, asked in the chat. */
    createdByAgent: boolean("created_by_agent").default(false).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("task_organization_status_idx").on(
      table.organizationId,
      table.status,
      table.dueOn
    ),
    check("task_status_check", sql`${table.status} in ('open', 'done')`),
    check(
      "task_assignee_check",
      sql`not (${table.assignedToAgent} and ${table.assigneeId} is not null)`
    ),
  ]
)
