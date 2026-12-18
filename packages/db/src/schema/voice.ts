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

/**
 * A voice call with Eve (C1), for one person in one workspace: when it started and ended, how long it lasted (never
 * past the cap), how it ended, and its transcript. The web starts and ends it; the voice engine, the agent's part (a
 * separate step), adds the lines.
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
  },
  (table) => [
    index("voice_call_person").on(
      table.organizationId,
      table.userId,
      table.startedAt
    ),
  ]
)
