import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"
import { knowledgeFolder } from "./knowledge.ts"

/** Where customers reach Eve, each on or off. */
export type SupportChannels = {
  web: boolean
  email: boolean
  sms: boolean
  updates: boolean
}

/**
 * A workspace's customer support rules (K3): what Eve may do for a customer alone (refund window and limit, cancel
 * before shipping, returns, address after shipping), who decides above the limit, the channels customers reach Eve
 * on, the ticket system an escalation opens a case in, with the last connection test and what it tested, and the
 * knowledge folder Eve answers customers' questions from (C-14).
 */
export const supportSettings = pgTable("support_settings", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  refundDays: integer("refund_days").default(30).notNull(),
  refundLimitCents: integer("refund_limit_cents").default(10000).notNull(),
  currency: text("currency").default("€").notNull(),
  cancelBeforeShipping: boolean("cancel_before_shipping")
    .default(true)
    .notNull(),
  returns: boolean("returns").default(true).notNull(),
  addressAfterShipping: boolean("address_after_shipping")
    .default(false)
    .notNull(),
  overLimit: text("over_limit", { enum: ["escalate", "owner"] })
    .default("escalate")
    .notNull(),
  channels: jsonb("channels")
    .$type<SupportChannels>()
    .default({ web: true, email: true, sms: false, updates: false })
    .notNull(),
  ticketSystem: text("ticket_system", {
    enum: ["built-in", "email", "webhook"],
  })
    .default("built-in")
    .notNull(),
  /** The inbox (email) or the https address (webhook) tickets go to. */
  ticketTarget: text("ticket_target").default("").notNull(),
  ticketTest: text("ticket_test", { enum: ["ok", "failed"] }),
  ticketTestedAt: timestamp("ticket_tested_at", { withTimezone: true }),
  /** The system and target the last test was about: a result for another one is not shown. */
  ticketTestedFor: text("ticket_tested_for"),
  /**
   * The folder of the knowledge base whose documents Eve may quote to customers (C-14); null: none, and Eve hands a
   * question about the business's rules to a person. Only documents every member can open are read from it.
   */
  helpFolderId: text("help_folder_id").references(() => knowledgeFolder.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
})

/**
 * An order of the workspace's shop, as the store sends it (the store connection is the agent's part, a separate step):
 * who bought it, what, for how much, and where it is now. Eve's verdicts are worked out from it and the rules.
 */
export const supportOrder = pgTable(
  "support_order",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    number: text("number").notNull(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    items: text("items").notNull(),
    totalCents: integer("total_cents").notNull(),
    status: text("status", {
      enum: ["processing", "shipped", "delivered", "returned", "cancelled"],
    }).notNull(),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull(),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("support_order_number").on(table.organizationId, table.number),
    index("support_order_customer").on(
      table.organizationId,
      table.customerEmail
    ),
  ]
)

/**
 * A customer conversation (K1): who, about what, on which channel, for which order, and where it stands. Eve answers
 * it ("eve") until it hands it over ("escalated", with why); a person who takes over owns it ("specialist") and Eve
 * stays silent; then it is resolved.
 */
export const supportCase = pgTable(
  "support_case",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    topic: text("topic").notNull(),
    channel: text("channel", { enum: ["web", "email", "sms"] }).notNull(),
    orderNumber: text("order_number"),
    status: text("status", {
      enum: ["eve", "escalated", "specialist", "resolved"],
    })
      .default("eve")
      .notNull(),
    escalation: text("escalation"),
    takeoverBy: text("takeover_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    escalatedAt: timestamp("escalated_at", { withTimezone: true }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    /** When a person last took it over: the customer's chat says they joined then (I9). */
    takeoverAt: timestamp("takeover_at", { withTimezone: true }),
    /**
     * The hash of the secret the customer's browser keeps for a conversation started on the web chat (I9): only that
     * browser reads and writes it. Null for conversations of other channels.
     */
    accessHash: text("access_hash"),
    /**
     * The customer proved the email they gave with a code sent to it (I9): only then does Eve read their orders. Until
     * then an order number and an email typed by anyone open nothing (the T27 defect). Only the code's SHA-256 is kept.
     */
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    /** When Eve needed the email proved: the customer's page offers the code from then on. */
    emailCheckAskedAt: timestamp("email_check_asked_at", {
      withTimezone: true,
    }),
    emailCodeHash: text("email_code_hash"),
    emailCodeExpiresAt: timestamp("email_code_expires_at", {
      withTimezone: true,
    }),
    emailCodeSentAt: timestamp("email_code_sent_at", { withTimezone: true }),
    emailCodeSends: integer("email_code_sends").default(0).notNull(),
    emailCodeTries: integer("email_code_tries").default(0).notNull(),
    resolvedBy: text("resolved_by").references(() => user.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    index("support_case_queue").on(table.organizationId, table.status),
    index("support_case_customer").on(
      table.organizationId,
      table.customerEmail
    ),
  ]
)

export type SupportMessageCard = {
  order: string
  status: "processing" | "shipped" | "delivered" | "returned" | "cancelled"
  items: string
  /** When it shipped or arrived, as an instant: the page writes it in the reader's language. */
  at: string | null
}

/** One message of a customer conversation: the customer's, Eve's or a person's, word for word. */
export const supportMessage = pgTable(
  "support_message",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    caseId: text("case_id")
      .notNull()
      .references(() => supportCase.id, { onDelete: "cascade" }),
    from: text("from", { enum: ["customer", "eve", "specialist"] }).notNull(),
    /** Who wrote it, as it was then: the customer's name, "Eve", or the person's name. */
    author: text("author").notNull(),
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    /** An order shown as a card under the text (I9's order update): its number, status and a few facts. */
    card: jsonb("card").$type<SupportMessageCard>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("support_message_case").on(table.caseId, table.createdAt)]
)
