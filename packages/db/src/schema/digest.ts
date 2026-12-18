import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * What waits on a person (I3): each approval or question Eve asked them, on any channel, from when it opened until it
 * was decided. Written by the agent as the session records it; the Monday email lists the open ones, numbered, so a
 * reply can answer them. Holds the title only, never what the tool would do.
 */
export const waitingRequest = pgTable(
  "waiting_request",
  {
    interactionId: text("interaction_id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sessionId: text("session_id").notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    /** One line under the title: the facts the tool gave for an approval, the question itself. */
    detail: text("detail").notNull().default(""),
    openedAt: timestamp("opened_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
  },
  (table) => [
    index("waiting_request_person_idx").on(
      table.organizationId,
      table.userId,
      table.settledAt
    ),
  ]
)

export type DigestItemRef = {
  n: number
  interactionId: string
  sessionId: string
  title: string
  detail: string
}

/**
 * A Monday email as it was sent (I3): to whom, for which workspace, and which request each number stood for, so a
 * reply of "approve 1" acts on the request the person read, even if the list has changed since.
 */
export const emailDigest = pgTable(
  "email_digest",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    items: jsonb("items").$type<DigestItemRef[]>().notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("email_digest_person_idx").on(table.userId, table.sentAt)]
)
