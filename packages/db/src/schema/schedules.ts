import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * Scheduled tasks (F5): what Eve does on its own at set times for one person in one workspace, and the runs it made.
 * A schedule belongs to the person who created it, inside the workspace it was created in: the result goes to that
 * person ("a chat with me", "my email"), so nobody else reads or changes it. The page and, later, the runner read and
 * write them through `schedules.ts`, always with the tenant that route auth verified.
 */
export const schedule = pgTable(
  "schedule",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** What Eve should do, in the person's words. */
    task: text("task").notNull(),
    repeat: text("repeat")
      .$type<"daily" | "weekdays" | "weekly" | "monthly">()
      .notNull(),
    /** The weekday of a weekly schedule (`mon`…`sun`); null otherwise. */
    day: text("day"),
    /** Local time of day, `HH:MM`, in `time_zone`. */
    time: text("time").notNull(),
    /** The person's zone when the schedule was saved: 08:00 stays 08:00 for them. */
    timeZone: text("time_zone").notNull(),
    deliver: text("deliver").$type<"chat" | "email" | "channel">().notNull(),
    /** Eve stops and asks before it sends, buys or changes anything. */
    askFirst: boolean("ask_first").default(true).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("schedule_owner_idx").on(table.organizationId, table.userId),
    check(
      "schedule_repeat_check",
      sql`${table.repeat} in ('daily', 'weekdays', 'weekly', 'monthly')`
    ),
    check(
      "schedule_deliver_check",
      sql`${table.deliver} in ('chat', 'email', 'channel')`
    ),
  ]
)

export const scheduleRun = pgTable(
  "schedule_run",
  {
    id: text("id").primaryKey(),
    /** Repeated from the schedule so every read can be narrowed to the tenant on this table too. */
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    scheduleId: text("schedule_id")
      .notNull()
      .references(() => schedule.id, { onDelete: "cascade" }),
    status: text("status").$type<"done" | "failed" | "waiting">().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }).notNull(),
    /** Where the result went, as it reads ("#team"); null when it stayed in the run. */
    sentTo: text("sent_to"),
    output: jsonb("output").$type<string[]>().notNull(),
    /** The run stopped to ask this. */
    question: jsonb("question").$type<{ text: string; options: string[] }>(),
    answer: text("answer"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (table) => [
    index("schedule_run_schedule_idx").on(table.scheduleId, table.startedAt),
    check(
      "schedule_run_status_check",
      sql`${table.status} in ('done', 'failed', 'waiting')`
    ),
  ]
)
