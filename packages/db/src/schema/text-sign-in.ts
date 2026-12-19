import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core"

import { user } from "./auth.ts"

/**
 * A sign-in by text (A4, "text us first", after T21 and T28): a browser asks for one and shows its code; the person
 * texts "SIGN IN <code>" to their agent number (G6) from the phone they proved there, and that browser signs in as them.
 * Nothing is sent to a phone. Only hashes are kept: the code's, for the text to find it, and the browser's secret, which
 * alone can read the result and finish. A row works ten minutes and signs in once.
 */
export const textSignIn = pgTable(
  "text_sign_in",
  {
    id: text("id").primaryKey(),
    /** SHA-256 of the six digits the page shows. */
    codeHash: text("code_hash").notNull(),
    /** SHA-256 of the random secret only the browser that asked holds. */
    secretHash: text("secret_hash").notNull(),
    /** Who texted the code, once they did. */
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    usedAt: timestamp("used_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("text_sign_in_code_idx").on(table.codeHash)]
)
