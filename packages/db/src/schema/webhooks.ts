import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * An address another system calls to start Eve's work in a workspace (H9): a name, what it starts (an instruction for
 * the agent), and its token, of which only the SHA-256 and the last four characters are kept.
 */
export const webhookEndpoint = pgTable(
  "webhook_endpoint",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    starts: text("starts").notNull(),
    tokenHash: text("token_hash").notNull(),
    tokenEnd: text("token_end").notNull(),
    state: text("state", { enum: ["active", "paused"] })
      .notNull()
      .default("active"),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastDeliveryAt: timestamp("last_delivery_at", { withTimezone: true }),
  },
  (table) => [index("webhook_endpoint_org_idx").on(table.organizationId)]
)

/**
 * One call to an endpoint (H9): when, how it went (received and waiting for the agent, refused for a wrong token, or
 * ignored because the endpoint is paused) and, when received, the body for the agent to start from. Once the agent
 * takes it up: when it started, its session, and the reply it ended on.
 */
export const webhookDelivery = pgTable(
  "webhook_delivery",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    endpointId: text("endpoint_id")
      .notNull()
      .references(() => webhookEndpoint.id, { onDelete: "cascade" }),
    result: text("result", {
      enum: ["delivered", "rejected", "ignored"],
    }).notNull(),
    note: text("note").notNull().default(""),
    payload: jsonb("payload"),
    size: integer("size").notNull().default(0),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    sessionId: text("session_id"),
    reply: text("reply"),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    index("webhook_delivery_endpoint_idx").on(
      table.endpointId,
      table.receivedAt
    ),
    index("webhook_delivery_org_idx").on(
      table.organizationId,
      table.receivedAt
    ),
  ]
)
