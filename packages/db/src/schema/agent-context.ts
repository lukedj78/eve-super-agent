import {
  boolean,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * What a person tells Eve about themselves (G3), in one workspace: what Eve calls itself for them, how to address
 * them, a few lines about their work, contact details, and what Eve may use. Private to the person: nobody else in the
 * workspace reads it. Read and written through `agent-context.ts`, always with the tenant route auth verified; the
 * agent reads it before answering (that wiring is a separate step).
 */
export const agentContext = pgTable(
  "agent_context",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    agentName: text("agent_name").notNull().default(""),
    yourName: text("your_name").notNull().default(""),
    about: text("about").notNull().default(""),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    address: text("address").notNull().default(""),
    /** YYYY-MM-DD, or empty. */
    birthday: text("birthday").notNull().default(""),
    useAddress: boolean("use_address").notNull().default(false),
    useBirthday: boolean("use_birthday").notNull().default(false),
    learn: boolean("learn").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.userId] })]
)
