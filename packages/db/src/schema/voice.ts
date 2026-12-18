import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/** One line of a call's transcript: who spoke and what was said. */
export type VoiceLine = { speaker: "you" | "eve"; text: string }

/** An approval a call waits on (C2): answered by saying approve or reject, or by a tap. */
export type VoicePending = {
  interactionId: string
  title: string
  detail: string
  approve: string
  reject: string
}

/**
 * A voice call with Eve (C1), for one person in one workspace: when it started and ended, how long it lasted (never
 * past the cap), how it ended, and its transcript. The web starts and ends it; the voice engine adds the lines,
 * keeps the agent session the call talks to, and the approval Eve waits on while the call is open (C2).
 */
export const voiceCall = pgTable(
  "voice_call",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    seconds: integer("seconds"),
    endReason: text("end_reason", { enum: ["hung-up", "cap", "dropped"] }),
    transcript: jsonb("transcript").$type<VoiceLine[]>().default([]).notNull(),
    /** The agent's session the call talks to, from its first turn. */
    chatSessionId: text("chat_session_id"),
    /** An approval Eve waits on (C2): the interaction to answer and its two options. */
    pending: jsonb("pending").$type<VoicePending | null>(),
  },
  (table) => [
    index("voice_call_person").on(
      table.organizationId,
      table.userId,
      table.startedAt
    ),
  ]
)
