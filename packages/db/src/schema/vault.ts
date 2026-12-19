import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import type { SealedSecret } from "../secrets.ts"
import { organization, user } from "./auth.ts"

const owner = {
  organizationId: text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
}

/**
 * What a person keeps in their vault (G9), in one workspace: logins (the password sealed, never listed), cards (only
 * the brand, the last four digits, the holder and the expiry: never the full number), addresses and contacts. Private
 * to the person; read and written through `vault.ts`, always for the session's person in the active workspace.
 */
export const vaultItem = pgTable(
  "vault_item",
  {
    id: text("id").primaryKey(),
    ...owner,
    kind: text("kind", {
      enum: ["login", "card", "address", "contact"],
    }).notNull(),
    /** login: the site; card: the brand; address: its label; contact: the name. */
    title: text("title").notNull(),
    /** login: the username; card: the last four digits; address: the lines; contact: how to reach them. */
    detail: text("detail").notNull().default(""),
    /** card: the holder. */
    holder: text("holder").notNull().default(""),
    /** card: MM/YY. */
    expires: text("expires").notNull().default(""),
    /** card: the one Eve pays with (the wallet, G8). */
    primary: boolean("primary").notNull().default(false),
    /** login: the password, sealed for the workspace, the person and this item. */
    sealed: jsonb("sealed").$type<SealedSecret>(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("vault_item_owner_idx").on(
      table.organizationId,
      table.userId,
      table.kind
    ),
  ]
)

/**
 * A private link that opens the vault (G9) for a short time, sent by Eve. Only the token's SHA-256 is kept; the
 * browser that opened it holds the token in an httpOnly cookie until the link closes.
 */
export const vaultLink = pgTable("vault_link", {
  tokenHash: text("token_hash").primaryKey(),
  ...owner,
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
})

/**
 * A sign-in Eve asks the person to approve (G7): which site, with which login, why and from which chat. Only the
 * link's token hash is kept; the link works for ten minutes and once.
 */
export const loginRequest = pgTable(
  "login_request",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    ...owner,
    site: text("site").notNull(),
    account: text("account").notNull(),
    /** Where the login comes from: the vault, or the password manager (G8). */
    source: text("source", { enum: ["vault", "manager"] }).notNull(),
    /** The vault's name as the person sees it ("Work vault"). */
    vault: text("vault").notNull().default(""),
    reason: text("reason").notNull(),
    chatId: text("chat_id"),
    chat: text("chat").notNull().default(""),
    status: text("status", { enum: ["waiting", "approved", "denied"] })
      .notNull()
      .default("waiting"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    /** When Eve's browser signed in with the approval: an approval is good for one sign-in. */
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (table) => [
    index("login_request_owner_idx").on(table.organizationId, table.userId),
  ]
)

/**
 * A site Eve's browser keeps a session for (G8): a name the person recognises, the site, the login it signs in with
 * and where that login comes from. Eve adds one after a sign-in the person allowed; the person can add one ahead.
 */
export const browserIdentity = pgTable(
  "browser_identity",
  {
    id: text("id").primaryKey(),
    ...owner,
    name: text("name").notNull(),
    site: text("site").notNull(),
    login: text("login").notNull(),
    source: text("source", { enum: ["vault", "manager"] }).notNull(),
    status: text("status", { enum: ["signed-in", "signed-out", "failed"] })
      .notNull()
      .default("signed-out"),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("browser_identity_owner_idx").on(table.organizationId, table.userId),
  ]
)

/** The person's rules for Eve's browser (G8) and their password manager, sealed. One row per person and workspace. */
export const browserSettings = pgTable(
  "browser_settings",
  {
    ...owner,
    askSignIn: boolean("ask_sign_in").notNull().default(true),
    /** Per purchase, in whole euros: above it Eve stops and asks. */
    purchaseLimit: integer("purchase_limit").notNull().default(100),
    keepDays: integer("keep_days").notNull().default(7),
    /** The password manager's vault name, when one is connected. */
    managerVault: text("manager_vault"),
    /** Its access token, sealed for the workspace and the person. */
    managerSealed: jsonb("manager_sealed").$type<SealedSecret>(),
    managerConnectedAt: timestamp("manager_connected_at", {
      withTimezone: true,
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.userId] })]
)
