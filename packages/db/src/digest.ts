import { and, count, eq, gte, inArray, isNull } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member, organization, user } from "./schema/auth.ts"
import { chatConversation } from "./schema/chats.ts"
import {
  type DigestItemRef,
  emailDigest,
  waitingRequest,
} from "./schema/digest.ts"
import { task } from "./schema/tasks.ts"

// The Monday email and its replies (I3). The agent keeps the list of what waits on each person as sessions ask and
// settle; the email numbers it, and a reply acts on the number it showed.

/** Records a request Eve opened for a person; the same request recorded twice stays one row. */
export async function recordWaitingRequest(
  db: Db,
  input: {
    interactionId: string
    organizationId: string
    userId: string
    sessionId: string
    kind: string
    title: string
    detail: string
  }
): Promise<void> {
  await db
    .insert(waitingRequest)
    .values({
      ...input,
      title: input.title.slice(0, 200),
      detail: input.detail.slice(0, 300),
    })
    .onConflictDoNothing()
}

/** Marks a request decided, however it ended. */
export async function settleWaitingRequest(
  db: Db,
  interactionId: string
): Promise<void> {
  await db
    .update(waitingRequest)
    .set({ settledAt: new Date() })
    .where(
      and(
        eq(waitingRequest.interactionId, interactionId),
        isNull(waitingRequest.settledAt)
      )
    )
}

export type WaitingItem = {
  interactionId: string
  sessionId: string
  kind: string
  title: string
  detail: string
  openedAt: Date
}

/** What still waits on the person in one workspace, oldest first. */
export async function listWaitingRequests(
  db: Db,
  organizationId: string,
  userId: string,
  limit = 20
): Promise<WaitingItem[]> {
  return db
    .select({
      interactionId: waitingRequest.interactionId,
      sessionId: waitingRequest.sessionId,
      kind: waitingRequest.kind,
      title: waitingRequest.title,
      detail: waitingRequest.detail,
      openedAt: waitingRequest.openedAt,
    })
    .from(waitingRequest)
    .where(
      and(
        eq(waitingRequest.organizationId, organizationId),
        eq(waitingRequest.userId, userId),
        isNull(waitingRequest.settledAt)
      )
    )
    .orderBy(waitingRequest.openedAt)
    .limit(limit)
}

export type DigestRecipient = {
  organizationId: string
  workspace: string
  userId: string
  name: string
  email: string
  timezone: string | null
}

/** Every member of every workspace, with what the email needs to greet them. */
export async function listDigestRecipients(db: Db): Promise<DigestRecipient[]> {
  return db
    .select({
      organizationId: member.organizationId,
      workspace: organization.name,
      userId: member.userId,
      name: user.name,
      email: user.email,
      timezone: user.timezone,
    })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .innerJoin(user, eq(user.id, member.userId))
    .orderBy(member.organizationId, member.userId)
}

/** The week's figures for one person: tasks they finished, conversations they had. */
export async function weekFigures(
  db: Db,
  organizationId: string,
  userId: string,
  since: Date
): Promise<{ tasksDone: number; conversations: number }> {
  const [[done], [talks]] = await Promise.all([
    db
      .select({ n: count() })
      .from(task)
      .where(
        and(
          eq(task.organizationId, organizationId),
          eq(task.assigneeId, userId),
          eq(task.status, "done"),
          gte(task.completedAt, since)
        )
      ),
    db
      .select({ n: count() })
      .from(chatConversation)
      .where(
        and(
          eq(chatConversation.organizationId, organizationId),
          eq(chatConversation.userId, userId),
          gte(chatConversation.updatedAt, since)
        )
      ),
  ])
  return { tasksDone: done?.n ?? 0, conversations: talks?.n ?? 0 }
}

/** Keeps the numbered list an email showed. */
export async function saveEmailDigest(
  db: Db,
  input: {
    id: string
    organizationId: string
    userId: string
    items: DigestItemRef[]
  }
): Promise<void> {
  await db.insert(emailDigest).values(input)
}

/**
 * A Monday email by its id, with who it went to and their place in its workspace; null when there is no such email or
 * the person is no longer a member there.
 */
export async function getEmailDigest(
  db: Db,
  id: string
): Promise<{
  organizationId: string
  userId: string
  email: string
  role: string
  workspace: string
  items: DigestItemRef[]
} | null> {
  const [row] = await db
    .select({
      organizationId: emailDigest.organizationId,
      userId: emailDigest.userId,
      email: user.email,
      role: member.role,
      workspace: organization.name,
      items: emailDigest.items,
    })
    .from(emailDigest)
    .innerJoin(user, eq(user.id, emailDigest.userId))
    .innerJoin(organization, eq(organization.id, emailDigest.organizationId))
    .innerJoin(
      member,
      and(
        eq(member.organizationId, emailDigest.organizationId),
        eq(member.userId, emailDigest.userId)
      )
    )
    .where(eq(emailDigest.id, id))
    .limit(1)
  return row ?? null
}

/** Which of these requests are still open. */
export async function openWaitingIds(
  db: Db,
  interactionIds: readonly string[]
): Promise<Set<string>> {
  if (interactionIds.length === 0) return new Set()
  const rows = await db
    .select({ id: waitingRequest.interactionId })
    .from(waitingRequest)
    .where(
      and(
        inArray(waitingRequest.interactionId, [...interactionIds]),
        isNull(waitingRequest.settledAt)
      )
    )
  return new Set(rows.map((row) => row.id))
}
