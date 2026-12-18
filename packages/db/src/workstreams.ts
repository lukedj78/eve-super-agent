import { and, desc, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member } from "./schema/auth.ts"
import { workstream } from "./schema/workstreams.ts"

// Ongoing work (F11), for its page and, later, the agent that keeps it as it works. Every function takes the tenant
// that route auth verified and the person: a piece of work is found only in its workspace and only by its person.
// Forgetting drops what Eve remembers; the chats themselves stay.

export const WORKSTREAM_NAME_MAX_LENGTH = 120
export const WORKSTREAM_TEXT_MAX_LENGTH = 500
export const WORKSTREAM_STATUSES = [
  "active",
  "waiting",
  "paused",
  "done",
] as const

export type WorkstreamStatus = (typeof WORKSTREAM_STATUSES)[number]

export type WorkstreamRecord = {
  id: string
  name: string
  status: WorkstreamStatus
  summary: string
  nextStep: string | null
  chatIds: string[]
  touchedAt: Date
}

/** A write the ongoing work refuses, named so the caller can say why in its own words. */
export class WorkstreamInputError extends Error {
  readonly code: "name" | "status" | "summary" | "next"
  constructor(code: WorkstreamInputError["code"]) {
    super(`Invalid workstream ${code}`)
    this.name = "WorkstreamInputError"
    this.code = code
  }
}

const mine = (organizationId: string, userId: string) =>
  and(
    eq(workstream.organizationId, organizationId),
    eq(workstream.userId, userId)
  )

/** The person's ongoing work, the most recently touched first. */
export async function listWorkstreams(
  db: Db,
  organizationId: string,
  userId: string
): Promise<WorkstreamRecord[]> {
  const rows = await db
    .select({
      id: workstream.id,
      name: workstream.name,
      status: workstream.status,
      summary: workstream.summary,
      nextStep: workstream.nextStep,
      chatIds: workstream.chatIds,
      touchedAt: workstream.touchedAt,
    })
    .from(workstream)
    .where(mine(organizationId, userId))
    .orderBy(desc(workstream.touchedAt), desc(workstream.id))
  return rows.map((row) => ({ ...row, touchedAt: new Date(row.touchedAt) }))
}

/**
 * What the agent writes as it works: a new piece of work, or the same one updated (by id), with the chat it came from
 * added to its chats. Null when the id names nothing of the person's in this workspace.
 */
export async function keepWorkstream(
  db: Db,
  organizationId: string,
  userId: string,
  input: {
    id?: string
    name: string
    status: WorkstreamStatus
    summary: string
    nextStep?: string | null
    chatId?: string
  }
): Promise<string | null> {
  const name = input.name.trim()
  if (!name || name.length > WORKSTREAM_NAME_MAX_LENGTH)
    throw new WorkstreamInputError("name")
  if (!WORKSTREAM_STATUSES.includes(input.status))
    throw new WorkstreamInputError("status")
  const summary = input.summary.trim()
  if (!summary || summary.length > WORKSTREAM_TEXT_MAX_LENGTH)
    throw new WorkstreamInputError("summary")
  const nextStep = input.nextStep?.trim() || null
  if (nextStep && nextStep.length > WORKSTREAM_TEXT_MAX_LENGTH)
    throw new WorkstreamInputError("next")
  const [person] = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId))
    )
    .limit(1)
  if (!person) throw new Error("Not a member of this workspace")
  const values = {
    name,
    status: input.status,
    summary,
    nextStep,
    touchedAt: new Date(),
  }
  if (!input.id) {
    const id = crypto.randomUUID()
    await db.insert(workstream).values({
      id,
      organizationId,
      userId,
      ...values,
      chatIds: input.chatId ? [input.chatId] : [],
    })
    return id
  }
  const [found] = await db
    .select({ chatIds: workstream.chatIds })
    .from(workstream)
    .where(and(mine(organizationId, userId), eq(workstream.id, input.id)))
    .limit(1)
  if (!found) return null
  const chatIds =
    input.chatId && !found.chatIds.includes(input.chatId)
      ? [input.chatId, ...found.chatIds]
      : found.chatIds
  await db
    .update(workstream)
    .set({ ...values, chatIds })
    .where(and(mine(organizationId, userId), eq(workstream.id, input.id)))
  return input.id
}

/** Eve forgets the piece of work; the chats stay. False when it is not the person's in this workspace. */
export async function forgetWorkstream(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .delete(workstream)
    .where(and(mine(organizationId, userId), eq(workstream.id, id)))
    .returning({ id: workstream.id })
  return rows.length > 0
}
