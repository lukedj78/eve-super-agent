import { sql } from "drizzle-orm"
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"
import { browserSession } from "./browser.ts"

/** One thing Eve did in the browser during a run, in order. `waiting`: it stopped there for a person; `failed`: it went wrong. */
export type RunEventRecord = {
  at: string
  kind: "open" | "click" | "type" | "read" | "download" | "wait" | "error"
  title: string
  detail?: string
  state?: "waiting" | "failed"
  /** An event the app wrote, named so each reader sees it in their own language: the person who asked stopped it. */
  code?: "stopped"
}

/**
 * A browser run Eve did for someone (E13), asked in the web or in a channel: its outcome, the sites it visited and every
 * event in order. The agent's browser (a separate step) records runs as it works; the page reads them and lets the person
 * who asked stop one, or sign in where it waits. A run done in a browser session of the web keeps that session, so the
 * sign-in it waits on can be handed over (D4).
 */
export const agentRun = pgTable(
  "agent_run",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Who asked for it; null when that account was deleted. */
    askedBy: text("asked_by").references(() => user.id, {
      onDelete: "set null",
    }),
    /** Where it was asked: web, slack, voice, phone, email. */
    channel: text("channel").notNull().default("web"),
    title: text("title").notNull(),
    outcome: text("outcome")
      .$type<"running" | "needs-you" | "succeeded" | "failed">()
      .notNull()
      .default("running"),
    /** The sites it visited, by host, in the order it first opened them. */
    sites: jsonb("sites").$type<string[]>().default([]).notNull(),
    events: jsonb("events").$type<RunEventRecord[]>().default([]).notNull(),
    /** The browser session it ran in, when it ran in one of the web. */
    sessionId: text("session_id").references(() => browserSession.id, {
      onDelete: "set null",
    }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    index("agent_run_organization_started_idx").on(
      table.organizationId,
      table.startedAt
    ),
    check(
      "agent_run_outcome_check",
      sql`${table.outcome} in ('running', 'needs-you', 'succeeded', 'failed')`
    ),
  ]
)
