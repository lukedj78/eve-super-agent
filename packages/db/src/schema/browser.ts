import {
  boolean,
  customType,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

export type BrowserStepRecord = {
  label: string
  status: "done" | "running" | "error"
}

/** A turn of a browser session's conversation: the person's message, or Eve's steps and words. */
export type BrowserTurnRecord =
  | { role: "user"; text: string; at: string }
  | {
      role: "eve"
      steps?: BrowserStepRecord[]
      text?: string
      at: string
    }

/** A question Eve waits on in a session (D3): options to pick from (and maybe an answer of one's own), or a free answer. */
export type BrowserPromptRecord =
  | {
      kind: "options"
      question: string
      context?: string
      options: { value: string; label: string; detail?: string }[]
      other?: boolean
    }
  | {
      kind: "text"
      question: string
      context?: string
      placeholder?: string
      optional?: boolean
    }

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
})

/**
 * A task Eve does in a browser or on a desktop for one person (D1): its conversation, where Eve is, and a question it
 * may be waiting on. The agent's browser creates sessions from a chat and adds Eve's turns and screenshots; the person
 * writes, stops Eve, answers and takes over.
 */
export const browserSession = pgTable(
  "browser_session",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    device: text("device", { enum: ["browser", "desktop"] })
      .notNull()
      .default("browser"),
    /** What the person picked before the first step: auto lets Eve choose. */
    devicePreference: text("device_preference", {
      enum: ["auto", "browser", "desktop"],
    })
      .notNull()
      .default("auto"),
    status: text("status", { enum: ["working", "waiting", "done", "stopped"] })
      .notNull()
      .default("stopped"),
    location: text("location"),
    turns: jsonb("turns").$type<BrowserTurnRecord[]>().default([]).notNull(),
    prompt: jsonb("prompt").$type<BrowserPromptRecord | null>(),
    /** The answer to the last prompt: its text, or empty when skipped. */
    answer: text("answer"),
    /** The chat the task came from: what the person writes here goes on in it. */
    chatSessionId: text("chat_session_id"),
    /** The browser the agent drives (its id at the browser service, or the local stand-in's). */
    remoteId: text("remote_id"),
    /** Where the live screen can be watched and taken over, while the browser runs. */
    liveUrl: text("live_url"),
    /** The person let Eve use the browser for this task: its steps no longer ask one by one. */
    approved: boolean("approved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("browser_session_person").on(table.organizationId, table.userId),
  ]
)

/** A screenshot taken during a session: when, what was on screen, and the picture. */
export const browserShot = pgTable(
  "browser_shot",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    sessionId: text("session_id")
      .notNull()
      .references(() => browserSession.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    /** The picture, a JPEG under 600 KB; null for a shot recorded without one. */
    image: bytea("image"),
    takenAt: timestamp("taken_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("browser_shot_session").on(table.sessionId, table.takenAt)]
)

/**
 * A handoff (D2): a link for the session's person to take the screen over at a step Eve can't do (a code, a
 * captcha). Kept only as the hash of its token; it works for a short time, for that person only.
 */
export const browserHandoff = pgTable("browser_handoff", {
  tokenHash: text("token_hash").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  sessionId: text("session_id")
    .notNull()
    .references(() => browserSession.id, { onDelete: "cascade" }),
  need: text("need").notNull(),
  steps: jsonb("steps").$type<string[]>().default([]).notNull(),
  stage: text("stage", { enum: ["waiting", "in-control", "handed-back"] })
    .notNull()
    .default("waiting"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
})
