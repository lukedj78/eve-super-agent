import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { organization, user } from "./auth.ts"

/**
 * The audit trail (H5): one row a change made in a workspace, by a person or by Eve on someone's behalf, and one row a
 * sign-in. Rows are only added; the one thing that changes later is `undone_at` (and who undid it), set once. The
 * change is kept as an action code and its parameters, so the page words it in the reader's language; the names of
 * the people are kept as they were, so the trail still reads after someone leaves. Read and written through
 * `audit.ts`, always with the tenant route auth verified.
 */
export const auditEvent = pgTable(
  "audit_event",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Who made the change; for Eve's changes, the person it acted for. */
    actorId: text("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    actorName: text("actor_name").notNull(),
    /** Eve made the change on `actor`'s behalf. */
    byAgent: boolean("by_agent").default(false).notNull(),
    kind: text("kind").$type<"change" | "signin">().notNull(),
    /** What happened, as a message key: `module.on`, `member.role`… */
    action: text("action").notNull(),
    /** Where it happened, as a message key: `capabilities`, `members`… */
    area: text("area").notNull(),
    /** The words the message needs: a module, a role, a name. */
    params: jsonb("params")
      .$type<Record<string, string>>()
      .default({})
      .notNull(),
    /** How to put it back; null: it cannot be undone. */
    undo: jsonb("undo").$type<Record<string, string>>(),
    undoneAt: timestamp("undone_at", { withTimezone: true }),
    undoneById: text("undone_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_event_org_idx").on(table.organizationId, table.createdAt),
    check("audit_event_kind_check", sql`${table.kind} in ('change', 'signin')`),
  ]
)
