import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * A code repository the workspace keeps notes on (F9), by its GitHub name (`owner/name`). One row per repository and
 * workspace; its notes go with it.
 */
export const repository = pgTable(
  "repository",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** The name in lower case, so `Acme/App` and `acme/app` are one repository. */
    key: text("key").notNull(),
    addedBy: text("added_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("repository_org_key").on(table.organizationId, table.key),
  ]
)

/**
 * What was learned about a repository (F9): how to build and test it, its style, how releases go, the traps. Written
 * by a person, or by Eve while it works there (a separate step), with where it came from (a pull request, a run).
 */
export const repoNote = pgTable(
  "repo_note",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    repositoryId: text("repository_id")
      .notNull()
      .references(() => repository.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["build", "style", "release", "gotcha"],
    }).notNull(),
    text: text("text").notNull(),
    /** Where it was learned: "PR #412", "run of Dec 3"; empty when a person wrote it down. */
    source: text("source").notNull().default(""),
    authorKind: text("author_kind", { enum: ["person", "agent"] })
      .notNull()
      .default("person"),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("repo_note_repo_idx").on(table.organizationId, table.repositoryId),
  ]
)
