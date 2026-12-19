import {
  boolean,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A person's agent number (G6), in one workspace: the phone number they text or call to reach Eve, taken from the
 * numbers the deployment's messaging provider owns. A person without a number yet keeps a row with `number` empty
 * and the time they asked, so the next free number goes to whoever asked first. A number belongs to one person in the
 * whole deployment: the unique index makes two people taking the same number at once fail for one of them.
 */
export const agentNumber = pgTable(
  "agent_number",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** E.164 (`+12025550188`), or null while the person waits for a free one. */
    number: text("number"),
    texts: boolean("texts").notNull().default(true),
    calls: boolean("calls").notNull().default(false),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true }),
    /**
     * The phone (E.164) the person proved is theirs by texting a code from it to this number (T6 defect, M-14): texts
     * are answered only from this phone, and only while it is still the phone saved in Agent context (G3).
     */
    verifiedPhone: text("verified_phone"),
    /** The open check: the phone it is for, the code's SHA-256, when it stops working, wrong tries so far. */
    checkPhone: text("check_phone"),
    checkCodeHash: text("check_code_hash"),
    checkExpiresAt: timestamp("check_expires_at", { withTimezone: true }),
    checkTries: integer("check_tries").notNull().default(0),
    /** Sign-in codes texted from the proved phone that matched nothing (A4), counted from the first in the window. */
    signInMisses: integer("sign_in_misses").notNull().default(0),
    signInMissesSince: timestamp("sign_in_misses_since", {
      withTimezone: true,
    }),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.userId] }),
    uniqueIndex("agent_number_number_idx").on(table.number),
  ]
)
