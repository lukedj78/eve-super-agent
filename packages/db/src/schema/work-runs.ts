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
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

// The pages of the work Eve does from a chat (E4, E6, E8): a coding task in a sandbox, an investigation, a piece of
// content with its review. The agent (a separate step) writes them as it works; the pages read them, and a person stops
// or restarts a coding task or marks its pull request ready. Every row is its workspace's.

/** A step of the work, as the chat's steps show it. */
export type WorkStepRecord = {
  title: string
  detail?: string
  status: "done" | "running" | "error" | "pending"
}

export type DiffLineRecord =
  | { kind: "context"; text: string; old: number; new: number }
  | { kind: "added"; text: string; new: number }
  | { kind: "removed"; text: string; old: number }

export type DiffFileRecord = {
  path: string
  added: number
  removed: number
  lines: DiffLineRecord[]
}

export type CodeCheckRecord = {
  name: string
  detail: string
  state: "passed" | "failed" | "running" | "pending"
}

/** A coding task Eve runs in a sandbox on a repository (E4). */
export const codeRun = pgTable(
  "code_run",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Who started it; null when that account was deleted. */
    startedBy: text("started_by").references(() => user.id, {
      onDelete: "set null",
    }),
    /** The chat it was started from (the agent's session id), to go back to it. */
    sessionId: text("session_id"),
    title: text("title").notNull(),
    /** What the person asked for, in their words: a run again starts from it. */
    task: text("task"),
    /** The investigation it was started from (C-4), to go back to it; null when started from a request alone. */
    investigationId: text("investigation_id").references(
      () => investigation.id,
      { onDelete: "set null" }
    ),
    repo: text("repo").notNull(),
    branch: text("branch").notNull(),
    model: text("model").notNull(),
    status: text("status")
      .$type<"running" | "done" | "failed">()
      .notNull()
      .default("running"),
    steps: jsonb("steps").$type<WorkStepRecord[]>().default([]).notNull(),
    files: jsonb("files").$type<DiffFileRecord[]>().default([]).notNull(),
    pullRequest: jsonb("pull_request").$type<{
      number: number
      title: string
      state: "draft" | "open"
    } | null>(),
    checks: jsonb("checks").$type<CodeCheckRecord[]>().default([]).notNull(),
    /** Why it stopped, in the agent's words. */
    failure: text("failure"),
    /** A stop the app wrote, named so each reader sees it in their own language. */
    failureCode: text("failure_code").$type<"stopped">(),
    /** A run again asked from the page, until the agent takes it up in a new session of its own. */
    restartRequestedAt: timestamp("restart_requested_at", {
      withTimezone: true,
    }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("code_run_org_started_idx").on(
      table.organizationId,
      table.startedAt
    ),
    index("code_run_investigation_idx").on(table.investigationId),
    check(
      "code_run_status_check",
      sql`${table.status} in ('running', 'done', 'failed')`
    ),
  ]
)

export type EvidenceRecord = {
  source: string
  kind: "logs" | "status" | "dashboard" | "analytics" | "deploys"
  finding: string
  at: string
  state: "supports" | "rules-out" | "no-answer"
}

/** Eve's answer to "why did this happen?" (E6): the conclusion, the evidence and the steps. */
export const investigation = pgTable(
  "investigation",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    askedBy: text("asked_by").references(() => user.id, {
      onDelete: "set null",
    }),
    question: text("question").notNull(),
    /** Where it was asked: a channel, or the web. */
    place: text("place").notNull(),
    status: text("status")
      .$type<"running" | "done">()
      .notNull()
      .default("running"),
    conclusion: jsonb("conclusion").$type<{
      text: string
      confidence: "high" | "medium" | "low"
      next: string
    } | null>(),
    evidence: jsonb("evidence").$type<EvidenceRecord[]>().default([]).notNull(),
    steps: jsonb("steps").$type<WorkStepRecord[]>().default([]).notNull(),
    /** The sources Eve means to check; while it runs, the evidence says how many it has. */
    planned: integer("planned"),
    askedAt: timestamp("asked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("investigation_org_asked_idx").on(
      table.organizationId,
      table.askedAt
    ),
  ]
)

export type ContentBlockRecord = {
  kind: "heading" | "paragraph"
  text: string
}

export type ContentVerdictRecord = {
  outcome: "ready" | "revise"
  summary: string
  findings: {
    rule: string
    quote: string
    fix: string
    severity: "high" | "medium" | "low"
  }[]
  passed: string[]
}

/** A piece Eve wrote and the reviewer's verdict on it (E8). */
export const contentDraft = pgTable(
  "content_draft",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    /** What it is: a blog post, a newsletter, a social thread. */
    kind: text("kind").notNull(),
    style: text("style").notNull(),
    version: integer("version").default(1).notNull(),
    body: jsonb("body").$type<ContentBlockRecord[]>().default([]).notNull(),
    /** Null while the reviewer has not answered, or when it could not run. */
    verdict: jsonb("verdict").$type<ContentVerdictRecord | null>(),
    /** The reviewer could not run on this version. */
    reviewFailed: boolean("review_failed").default(false).notNull(),
    /** Where the CMS keeps it once Eve published it (E9): its id there, and the version that went out. */
    publishedRef: text("published_ref"),
    publishedVersion: integer("published_version"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    editedAt: timestamp("edited_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("content_draft_org_edited_idx").on(
      table.organizationId,
      table.editedAt
    ),
  ]
)
