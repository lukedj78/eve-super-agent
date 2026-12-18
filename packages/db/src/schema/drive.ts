import {
  boolean,
  customType,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
})

/**
 * The workspace's drive (E3): the files Eve works on, as they are saved. People upload into it; Eve reads a copy (the
 * snapshot), changes files there, and its changes wait in `drive_change` until someone saves them back. Read and written
 * through `drive.ts`, always with the tenant route auth verified. The bytes sit in their own table so a list never
 * reads them.
 */
export const driveFile = pgTable(
  "drive_file",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    /** Who saved it last; null when Eve did, or that account was deleted. */
    changedBy: text("changed_by").references(() => user.id, {
      onDelete: "set null",
    }),
    /** Eve saved it last (its change, saved by a person, keeps Eve as the one who changed it). */
    changedByAgent: boolean("changed_by_agent").default(false).notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("drive_file_name_idx").on(table.organizationId, table.name),
  ]
)

export const driveBlob = pgTable("drive_blob", {
  fileId: text("file_id")
    .primaryKey()
    .references(() => driveFile.id, { onDelete: "cascade" }),
  bytes: bytea("bytes").notNull(),
})

/**
 * A change Eve made in its copy and nobody has saved yet: a new file, or new bytes for a file of the drive (by name).
 * Saving moves every change into the drive at once.
 */
export const driveChange = pgTable(
  "drive_change",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    bytes: bytea("bytes").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.name] })]
)

/** When Eve's copy was taken, and a save under way (the drive is busy while `savingSince` is set and recent). */
export const driveState = pgTable("drive_state", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  snapshotAt: timestamp("snapshot_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  savingSince: timestamp("saving_since", { withTimezone: true }),
})
