import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  customType,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
})

/**
 * Library (F7): the files Eve made for a person and the files people uploaded for it, per workspace. A file is the
 * person's own (`personal`) or the workspace's (`workspace`); the bytes sit in their own table so a list never reads
 * them. Read and written through `library.ts`, always with the tenant route auth verified.
 */
export const libraryAsset = pgTable(
  "library_asset",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Who uploaded it, or the person Eve made it for. */
    ownerId: text("owner_id").references(() => user.id, {
      onDelete: "set null",
    }),
    scope: text("scope").$type<"personal" | "workspace">().notNull(),
    name: text("name").notNull(),
    kind: text("kind")
      .$type<"image" | "document" | "data" | "video">()
      .notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    byAgent: boolean("by_agent").default(false).notNull(),
    /** The chat it was made in, by the agent's id and its title. */
    chatId: text("chat_id"),
    chatTitle: text("chat_title"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("library_asset_org_idx").on(table.organizationId, table.createdAt),
    check(
      "library_asset_scope_check",
      sql`${table.scope} in ('personal', 'workspace')`
    ),
    check(
      "library_asset_kind_check",
      sql`${table.kind} in ('image', 'document', 'data', 'video')`
    ),
  ]
)

export const libraryBlob = pgTable("library_blob", {
  assetId: text("asset_id")
    .primaryKey()
    .references(() => libraryAsset.id, { onDelete: "cascade" }),
  /** Repeated so the read of the bytes is narrowed to the tenant too. */
  organizationId: text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  bytes: bytea("bytes").notNull(),
})
