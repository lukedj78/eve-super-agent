import { randomUUID } from "node:crypto"

import { and, desc, eq, isNull } from "drizzle-orm"

import type { Db } from "./client.ts"
import {
  voiceCall,
  type VoiceLine,
  type VoicePending,
} from "./schema/voice.ts"

export type { VoiceLine, VoicePending }

// Voice calls (C1). A person starts a call from the web, in the workspace the session is active in; starting one ends
// any call of theirs still open there. A call lasts at most VOICE_CALL_MINUTES: its length is counted on the server,
// never past the cap. The transcript is the voice engine's to write (the agent's part, a separate step). Every read
// and write is for one person in one workspace.

export const VOICE_CALL_MINUTES = 10
export const VOICE_END_REASONS = ["hung-up", "cap", "dropped"] as const
export type VoiceEndReason = (typeof VOICE_END_REASONS)[number]
export const isVoiceEndReason = (value: unknown): value is VoiceEndReason =>
  typeof value === "string" &&
  (VOICE_END_REASONS as readonly string[]).includes(value)

const CAP_SECONDS = VOICE_CALL_MINUTES * 60
const lengthOf = (startedAt: Date, now: Date) =>
  Math.max(
    0,
    Math.min(
      CAP_SECONDS,
      Math.round((now.getTime() - startedAt.getTime()) / 1000)
    )
  )

async function closeOpen(
  db: Db,
  organizationId: string,
  userId: string,
  now: Date
) {
  const open = await db
    .select({ id: voiceCall.id, startedAt: voiceCall.startedAt })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.organizationId, organizationId),
        eq(voiceCall.userId, userId),
        isNull(voiceCall.endedAt)
      )
    )
  for (const call of open)
    await db
      .update(voiceCall)
      .set({
        endedAt: now,
        seconds: lengthOf(call.startedAt, now),
        endReason: "dropped",
      })
      .where(eq(voiceCall.id, call.id))
}

/** Starts a call for the person, ending any still open; its id. */
export async function startVoiceCall(
  db: Db,
  organizationId: string,
  userId: string,
  now: Date = new Date()
): Promise<string> {
  await closeOpen(db, organizationId, userId, now)
  const id = randomUUID()
  await db
    .insert(voiceCall)
    .values({ id, organizationId, userId, startedAt: now })
  return id
}

/**
 * Ends the person's open call and answers its length in seconds; null when it is not theirs, not in this workspace or
 * already ended. A call past the cap ends as "cap" whatever the caller said.
 */
export async function endVoiceCall(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  reason: VoiceEndReason,
  now: Date = new Date()
): Promise<number | null> {
  const [call] = await db
    .select({ startedAt: voiceCall.startedAt })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.organizationId, organizationId),
        eq(voiceCall.userId, userId),
        eq(voiceCall.id, id),
        isNull(voiceCall.endedAt)
      )
    )
  if (!call) return null
  const seconds = lengthOf(call.startedAt, now)
  await db
    .update(voiceCall)
    .set({
      endedAt: now,
      seconds,
      endReason: seconds >= CAP_SECONDS ? "cap" : reason,
    })
    .where(eq(voiceCall.id, id))
  return seconds
}

/** Adds a line to the person's open call; false when the call is not theirs or already ended. */
export async function addVoiceLine(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  line: VoiceLine
): Promise<boolean> {
  const text = String(line?.text ?? "")
    .trim()
    .slice(0, 2000)
  if (!text || (line?.speaker !== "you" && line?.speaker !== "eve"))
    return false
  const [call] = await db
    .select({ transcript: voiceCall.transcript })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.organizationId, organizationId),
        eq(voiceCall.userId, userId),
        eq(voiceCall.id, id),
        isNull(voiceCall.endedAt)
      )
    )
  if (!call) return false
  await db
    .update(voiceCall)
    .set({ transcript: [...call.transcript, { speaker: line.speaker, text }] })
    .where(eq(voiceCall.id, id))
  return true
}

export type VoiceCallRecord = {
  id: string
  startedAt: Date
  endedAt: Date | null
  seconds: number | null
  endReason: VoiceEndReason | null
  transcript: VoiceLine[]
}

/** The person's calls in this workspace, the latest first. */
export async function listVoiceCalls(
  db: Db,
  organizationId: string,
  userId: string,
  limit = 20
): Promise<VoiceCallRecord[]> {
  return db
    .select({
      id: voiceCall.id,
      startedAt: voiceCall.startedAt,
      endedAt: voiceCall.endedAt,
      seconds: voiceCall.seconds,
      endReason: voiceCall.endReason,
      transcript: voiceCall.transcript,
    })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.organizationId, organizationId),
        eq(voiceCall.userId, userId)
      )
    )
    .orderBy(desc(voiceCall.startedAt))
    .limit(limit)
}

export type OpenVoiceCall = {
  id: string
  chatSessionId: string | null
  pending: VoicePending | null
}

/** The person's call while it is open; null when it is not theirs, not in this workspace, or ended. */
export async function openVoiceCall(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<OpenVoiceCall | null> {
  const [call] = await db
    .select({
      id: voiceCall.id,
      chatSessionId: voiceCall.chatSessionId,
      pending: voiceCall.pending,
      startedAt: voiceCall.startedAt,
    })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.organizationId, organizationId),
        eq(voiceCall.userId, userId),
        eq(voiceCall.id, id),
        isNull(voiceCall.endedAt)
      )
    )
  if (!call || lengthOf(call.startedAt, new Date()) >= CAP_SECONDS) return null
  return { id: call.id, chatSessionId: call.chatSessionId, pending: call.pending }
}

/** Keeps the call's agent session and the approval it waits on (null when none). */
export async function updateVoiceCall(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  change: { chatSessionId?: string; pending?: VoicePending | null }
): Promise<void> {
  await db
    .update(voiceCall)
    .set(change)
    .where(
      and(
        eq(voiceCall.organizationId, organizationId),
        eq(voiceCall.userId, userId),
        eq(voiceCall.id, id)
      )
    )
}
