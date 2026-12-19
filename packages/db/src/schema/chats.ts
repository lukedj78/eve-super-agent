import {
  bigint,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/** One turn of a shared copy, frozen as it was: what the person wrote and the files they sent, what Eve answered. */
export type SharedTurn =
  | {
      role: "user"
      text: string
      files?: { name: string; type: string; size?: number }[]
    }
  | { role: "assistant"; text: string[] }

/**
 * A conversation with Eve (B17), on the web or a channel, for one person in one workspace. The id is the agent's
 * session id. The web records its own chats as they start and grow; a channel's conversations and every
 * conversation's usage (tokens, cost) are the agent's to write (a separate step), and stay empty until then.
 */
export const chatConversation = pgTable(
  "chat_conversation",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").default("").notNull(),
    channel: text("channel", {
      enum: ["web", "slack", "voice", "phone", "email"],
    })
      .default("web")
      .notNull(),
    /** The messages the person sent. */
    messages: integer("messages").default(0).notNull(),
    /**
     * Where Eve works when this chat needs a screen (B1): picked in the composer before the first message and fixed
     * from then on. Null for a chat that never offered the choice; the agent's browser reads it as auto.
     */
    device: text("device", { enum: ["auto", "browser", "desktop"] }),
    tokens: integer("tokens"),
    /** Estimated cost in millionths of a dollar. */
    costMicros: bigint("cost_micros", { mode: "number" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("chat_conversation_person").on(
      table.organizationId,
      table.userId,
      table.updatedAt
    ),
  ]
)

/**
 * A read-only copy of a conversation shared with the workspace (B14): frozen when it was shared, opened by a link that
 * carries a token the server keeps only as its hash. Stopping the share keeps the row, so the link says it was stopped.
 */
export const chatShare = pgTable(
  "chat_share",
  {
    tokenHash: text("token_hash").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => chatConversation.id, { onDelete: "cascade" }),
    sharedBy: text("shared_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    turns: jsonb("turns").$type<SharedTurn[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [index("chat_share_conversation").on(table.conversationId)]
)
