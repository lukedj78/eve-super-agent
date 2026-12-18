import { and, desc, eq, gte, isNotNull, isNull } from "drizzle-orm"

import type { Db } from "./client.ts"
import { auditEvent } from "./schema/audit.ts"
import { member, user } from "./schema/auth.ts"

// The audit trail (H5). Every write here takes the workspace the caller's session is active in; an event is read,
// listed and undone only inside it. Rows are added, never rewritten: undoing marks the event once and adds an event of
// its own.

export type AuditKind = "change" | "signin"

export type AuditEntry = {
  id: string
  actorId: string | null
  actorName: string
  byAgent: boolean
  kind: AuditKind
  action: string
  area: string
  params: Record<string, string>
  undo: Record<string, string> | null
  undoneAt: Date | null
  createdAt: Date
}

/** The most events a page reads at once. */
export const AUDIT_PAGE_SIZE = 500

export async function recordAudit(
  db: Db,
  organizationId: string,
  event: {
    actorId: string | null
    actorName: string
    byAgent?: boolean
    kind?: AuditKind
    action: string
    area: string
    params?: Record<string, string>
    undo?: Record<string, string> | null
  }
): Promise<string> {
  const id = crypto.randomUUID()
  await db.insert(auditEvent).values({
    id,
    organizationId,
    actorId: event.actorId,
    actorName: event.actorName,
    byAgent: event.byAgent ?? false,
    kind: event.kind ?? "change",
    action: event.action,
    area: event.area,
    params: event.params ?? {},
    undo: event.undo ?? null,
  })
  return id
}

/** A sign-in, in every workspace the person belongs to: each workspace's owners see who came in. */
export async function recordSignIn(db: Db, userId: string): Promise<void> {
  const rows = await db
    .select({ organizationId: member.organizationId, name: user.name })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.userId, userId))
  if (rows.length === 0) return
  await db.insert(auditEvent).values(
    rows.map((row) => ({
      id: crypto.randomUUID(),
      organizationId: row.organizationId,
      actorId: userId,
      actorName: row.name,
      kind: "signin" as const,
      action: "signin",
      area: "signin",
    }))
  )
}

/** The workspace's events since a moment (or all of them), newest first, at most `AUDIT_PAGE_SIZE`. */
export async function listAudit(
  db: Db,
  organizationId: string,
  since: Date | null
): Promise<AuditEntry[]> {
  const rows = await db
    .select()
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.organizationId, organizationId),
        since ? gte(auditEvent.createdAt, since) : undefined
      )
    )
    .orderBy(desc(auditEvent.createdAt), desc(auditEvent.id))
    .limit(AUDIT_PAGE_SIZE)
  return rows.map(entry)
}

/** One event of this workspace, or null. */
export async function getAuditEvent(
  db: Db,
  organizationId: string,
  id: string
): Promise<AuditEntry | null> {
  const [row] = await db
    .select()
    .from(auditEvent)
    .where(
      and(eq(auditEvent.organizationId, organizationId), eq(auditEvent.id, id))
    )
    .limit(1)
  return row ? entry(row) : null
}

/**
 * Marks an event of this workspace undone, once, and answers whether this call did it. An event with no way back, or
 * already undone, is left as it is.
 */
export async function markAuditUndone(
  db: Db,
  organizationId: string,
  id: string,
  undoneById: string
): Promise<boolean> {
  const rows = await db
    .update(auditEvent)
    .set({ undoneAt: new Date(), undoneById })
    .where(
      and(
        eq(auditEvent.organizationId, organizationId),
        eq(auditEvent.id, id),
        isNotNull(auditEvent.undo),
        isNull(auditEvent.undoneAt)
      )
    )
    .returning({ id: auditEvent.id })
  return rows.length === 1
}

function entry(row: typeof auditEvent.$inferSelect): AuditEntry {
  return {
    id: row.id,
    actorId: row.actorId,
    actorName: row.actorName,
    byAgent: row.byAgent,
    kind: row.kind,
    action: row.action,
    area: row.area,
    params: row.params,
    undo: row.undo,
    undoneAt: row.undoneAt,
    createdAt: row.createdAt,
  }
}
