import { sql } from "drizzle-orm"
import {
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
 * The software factory (E15, E16, E5): the repositories it works on, the threads it takes part in (GitHub issues and pull
 * requests, Slack), the pull requests it opened and its runs through the five stations. The agent's factory (a separate
 * step) writes them through `factory.ts`; the pages read them, onboard a repository, reply in a thread, stop a run and
 * answer a station's question. Every row is its workspace's.
 */
export const factoryRepo = pgTable(
  "factory_repo",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** owner/name, as GitHub writes it. */
    name: text("name").notNull(),
    state: text("state")
      .$type<"active" | "onboarding" | "failed">()
      .notNull()
      .default("onboarding"),
    /** The pull request that sets it up; null until Eve opens it. */
    setupPullRequest: integer("setup_pull_request"),
    /** Who added it: Eve sets it up as them. */
    addedBy: text("added_by").references(() => user.id, {
      onDelete: "set null",
    }),
    /** When the agent took up its setup; null until then, so it starts once. */
    setupStartedAt: timestamp("setup_started_at", { withTimezone: true }),
    /** When it last changed state: onboarded, or its setup failed. */
    changedAt: timestamp("changed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("factory_repo_name_idx").on(table.organizationId, table.name),
    check(
      "factory_repo_state_check",
      sql`${table.state} in ('active', 'onboarding', 'failed')`
    ),
  ]
)

export type FactoryThreadTarget =
  | { kind: "github"; repo: string; number: number }
  | { kind: "slack"; team: string; channel: string; threadTs: string }

export type FactoryMessageRecord = {
  author: string
  agent?: boolean
  /** A person of the workspace who wrote it here; the agent sends it on to GitHub or Slack. */
  userId?: string
  /** For a message written on the board: false until the agent sent it on. */
  sent?: boolean
  at: string
  text: string
}

export const factoryThread = pgTable(
  "factory_thread",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    source: text("source").$type<"github" | "slack">().notNull(),
    title: text("title").notNull(),
    /** Where it is: owner/repo#12, or #channel. */
    place: text("place").notNull(),
    /** The conversation as the channel knows it (github:owner/repo#12, slack:team:channel:ts); null for older rows. */
    ref: text("ref"),
    /** Where a reply written on the board goes: the issue or pull request, or the Slack thread. */
    target: jsonb("target").$type<FactoryThreadTarget | null>(),
    state: text("state")
      .$type<
        | "needs-reply"
        | "answered"
        | "in-review"
        | "reproducing"
        | "silent"
        | "closed"
      >()
      .notNull(),
    decision: text("decision").notNull().default(""),
    messages: jsonb("messages")
      .$type<FactoryMessageRecord[]>()
      .default([])
      .notNull(),
    /** When Eve first answered in it; null before. */
    firstReplyAt: timestamp("first_reply_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("factory_thread_org_updated_idx").on(
      table.organizationId,
      table.updatedAt
    ),
    uniqueIndex("factory_thread_ref_idx").on(table.organizationId, table.ref),
  ]
)

export const factoryPullRequest = pgTable(
  "factory_pull_request",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    repo: text("repo").notNull(),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    state: text("state")
      .$type<"draft" | "open" | "merged" | "closed">()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("factory_pull_request_idx").on(
      table.organizationId,
      table.repo,
      table.number
    ),
  ]
)

export type FactoryStationRecord = {
  key: "classifier" | "researcher" | "analyst" | "implementer" | "reviewer"
  state: "done" | "running" | "waiting" | "asking" | "failed"
  result?: string
}

export type FactoryStepRecord = {
  title: string
  detail?: string
  status: "done" | "running" | "error" | "pending"
}

export const factoryRun = pgTable(
  "factory_run",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** The ticket's number where it came from. */
    number: integer("number").notNull(),
    title: text("title").notNull(),
    /** Where it came from: GitHub, Linear, a web form. */
    source: text("source").notNull(),
    status: text("status")
      .$type<"running" | "paused" | "failed" | "done">()
      .notNull()
      .default("running"),
    stations: jsonb("stations").$type<FactoryStationRecord[]>().notNull(),
    /** The steps of the station at work, or of the one that stopped. */
    steps: jsonb("steps").$type<FactoryStepRecord[]>().default([]).notNull(),
    pullRequest: jsonb("pull_request").$type<{
      number: number
      title: string
      repo: string
      files: number
      added: number
      removed: number
    } | null>(),
    /** The station that asked the question, and stays so once it is answered. */
    questionStation: text("question_station").$type<
      FactoryStationRecord["key"]
    >(),
    question: text("question"),
    answer: text("answer"),
    answeredBy: text("answered_by").references(() => user.id, {
      onDelete: "set null",
    }),
    failure: text("failure"),
    /** The repository the ticket is on (`owner/name`), for a run the agent started. */
    repo: text("repo"),
    /** The member who handed the ticket to Eve: the run works as them. */
    startedBy: text("started_by").references(() => user.id, {
      onDelete: "set null",
    }),
    /** Set when a person answers or restarts it on its page; cleared once the agent takes it up again. */
    resumeRequestedAt: timestamp("resume_requested_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("factory_run_org_started_idx").on(
      table.organizationId,
      table.startedAt
    ),
    uniqueIndex("factory_run_ticket_idx").on(
      table.organizationId,
      table.repo,
      table.number
    ),
  ]
)
