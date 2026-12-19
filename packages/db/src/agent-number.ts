import { createHash, randomInt } from "node:crypto"

import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  notInArray,
} from "drizzle-orm"

import type { Db } from "./client.ts"
import { agentContext } from "./schema/agent-context.ts"
import { agentNumber } from "./schema/agent-number.ts"
import { member, user } from "./schema/auth.ts"

// Agent numbers (G6): the phone numbers the deployment's messaging provider owns are handed out one per person, in the
// order people asked. The numbers come from the deployment's settings (`EVE_MESSAGING_NUMBERS`), never from a call to
// the provider: buying or releasing a number is done at the provider, by whoever runs Eve. Nothing here sends or
// receives a message; the agent's messaging channel is a separate step.

const E164 = /^\+[1-9]\d{6,14}$/

/** The numbers in the deployment's setting, in its order: E.164 only, each once. */
export function parseNumberPool(raw: string | undefined): string[] {
  const numbers = (raw ?? "")
    .split(/[,;\n]+/)
    .map((value) => value.replace(/[()\s.-]/g, ""))
    .filter((value) => E164.test(value))
  return [...new Set(numbers)]
}

export type AgentNumberRecord = {
  number: string
  texts: boolean
  calls: boolean
  /** The phone the person proved is theirs (texting a code from it), or null. */
  verifiedPhone: string | null
}

export type AgentNumberClaim =
  | { status: "ready"; record: AgentNumberRecord }
  /** Every number is taken; the person keeps their place for the next free one. */
  | { status: "waiting" }

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  ((error as { code?: string }).code === "23505" ||
    isUniqueViolation((error as { cause?: unknown }).cause))

/**
 * The person's number in the workspace, taking a free one when they have none and it is their turn. Called each time
 * the page loads: a person who waits gets a number as soon as one frees up and nobody who asked earlier is waiting.
 */
export async function claimAgentNumber(
  db: Db,
  pool: readonly string[],
  organizationId: string,
  userId: string,
  now: Date = new Date()
): Promise<AgentNumberClaim> {
  const mine = and(
    eq(agentNumber.organizationId, organizationId),
    eq(agentNumber.userId, userId)
  )
  // An empty setting is a deployment not set up (or set up wrong): nobody's number is touched.
  if (pool.length === 0) return { status: "waiting" }
  await db
    .insert(agentNumber)
    .values({ organizationId, userId, requestedAt: now })
    .onConflictDoNothing()
  // A number taken out of the setting is no longer Eve's: whoever held it waits again, from when they first asked.
  await db
    .update(agentNumber)
    .set({ number: null, assignedAt: null })
    .where(
      and(
        isNotNull(agentNumber.number),
        notInArray(agentNumber.number, [...pool])
      )
    )
  const [row] = await db.select().from(agentNumber).where(mine).limit(1)
  if (!row) return { status: "waiting" }
  if (row.number)
    return {
      status: "ready",
      record: {
        number: row.number,
        texts: row.texts,
        calls: row.calls,
        verifiedPhone: row.verifiedPhone,
      },
    }
  const [taken, waiters] = await Promise.all([
    db
      .select({ number: agentNumber.number })
      .from(agentNumber)
      .where(inArray(agentNumber.number, [...pool])),
    db
      .select({
        organizationId: agentNumber.organizationId,
        userId: agentNumber.userId,
      })
      .from(agentNumber)
      .where(isNull(agentNumber.number))
      .orderBy(
        asc(agentNumber.requestedAt),
        asc(agentNumber.organizationId),
        asc(agentNumber.userId)
      ),
  ])
  const used = new Set(taken.map((item) => item.number))
  const free = pool.filter((number) => !used.has(number))
  const place = waiters.findIndex(
    (item) => item.organizationId === organizationId && item.userId === userId
  )
  const number = place >= 0 ? free[place] : undefined
  if (!number) return { status: "waiting" }
  try {
    await db
      .update(agentNumber)
      .set({ number, assignedAt: now })
      .where(and(mine, isNull(agentNumber.number)))
  } catch (error) {
    // Someone took the same number a moment earlier: the next load tries the next free one.
    if (isUniqueViolation(error)) return { status: "waiting" }
    throw error
  }
  return {
    status: "ready",
    record: {
      number,
      texts: row.texts,
      calls: row.calls,
      verifiedPhone: row.verifiedPhone,
    },
  }
}

/** Which channels Eve answers on the person's number. */
export async function setAgentNumberChannels(
  db: Db,
  organizationId: string,
  userId: string,
  channels: { texts: boolean; calls: boolean }
): Promise<void> {
  await db
    .update(agentNumber)
    .set({ texts: channels.texts, calls: channels.calls })
    .where(
      and(
        eq(agentNumber.organizationId, organizationId),
        eq(agentNumber.userId, userId)
      )
    )
}

/** `+12025550188` as people write it: `+1 (202) 555-0188` for North American numbers, the E.164 form otherwise. */
export function formatPhoneNumber(number: string): string {
  const match = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(number)
  return match ? `+1 (${match[1]}) ${match[2]}-${match[3]}` : number
}

export type TextsMember = {
  organizationId: string
  userId: string
  role: string
  /** IANA zone from the profile (G1), for the times Eve writes back; null when the person kept the browser's. */
  timezone: string | null
}

/**
 * Who a text to an agent number comes from (I4): the person the number belongs to, with texts on, and only when it
 * comes from the phone they saved in their context (G3). A number alone says whose Eve was reached, not who wrote:
 * a text from any other phone finds no one.
 */
export async function findTextsMember(
  db: Db,
  to: string,
  from: string
): Promise<TextsMember | null> {
  const number = parseNumberPool(to)[0]
  const sender = parseNumberPool(from)[0]
  if (!number || !sender) return null
  const [row] = await db
    .select({
      organizationId: agentNumber.organizationId,
      userId: agentNumber.userId,
      role: member.role,
      timezone: user.timezone,
      phone: agentContext.phone,
      verifiedPhone: agentNumber.verifiedPhone,
    })
    .from(agentNumber)
    .innerJoin(
      member,
      and(
        eq(member.organizationId, agentNumber.organizationId),
        eq(member.userId, agentNumber.userId)
      )
    )
    .innerJoin(
      agentContext,
      and(
        eq(agentContext.organizationId, agentNumber.organizationId),
        eq(agentContext.userId, agentNumber.userId)
      )
    )
    .innerJoin(user, eq(user.id, agentNumber.userId))
    .where(and(eq(agentNumber.number, number), eq(agentNumber.texts, true)))
    .limit(1)
  // The phone saved now, and proved with a code: a phone typed in Agent context alone is not enough (T6 defect).
  if (
    !row ||
    parseNumberPool(row.phone)[0] !== sender ||
    row.verifiedPhone !== sender
  )
    return null
  return {
    organizationId: row.organizationId,
    userId: row.userId,
    role: row.role,
    timezone: row.timezone,
  }
}

/**
 * Where Eve may text a person on her own (C-7, a watch's alert): from their agent number, with texts on, to the phone
 * they proved, and only while it is still the phone saved in their context. Null otherwise: Eve never texts a phone
 * nobody proved.
 */
export async function textsLineOf(
  db: Db,
  organizationId: string,
  userId: string
): Promise<{ from: string; to: string } | null> {
  const [row] = await db
    .select({
      number: agentNumber.number,
      phone: agentContext.phone,
      verifiedPhone: agentNumber.verifiedPhone,
    })
    .from(agentNumber)
    .innerJoin(
      member,
      and(
        eq(member.organizationId, agentNumber.organizationId),
        eq(member.userId, agentNumber.userId)
      )
    )
    .innerJoin(
      agentContext,
      and(
        eq(agentContext.organizationId, agentNumber.organizationId),
        eq(agentContext.userId, agentNumber.userId)
      )
    )
    .where(
      and(
        eq(agentNumber.organizationId, organizationId),
        eq(agentNumber.userId, userId),
        eq(agentNumber.texts, true)
      )
    )
    .limit(1)
  const from = parseNumberPool(row?.number ?? undefined)[0]
  const to = parseNumberPool(row?.phone ?? undefined)[0]
  if (!row || !from || !to || row.verifiedPhone !== to) return null
  return { from, to }
}

// Proving a phone (T6 defect, M-14). T6 recognised a person on iMessage by the phone typed on their profile, with no
// code, so anyone could type someone else's phone and have Eve text that stranger their conversations. Here the person
// asks for a code on the agent number page (G6) and texts it from the phone to their own agent number: the text proves
// the phone is in their hands, and Eve sends nothing to the phone before it. No message goes out to ask: the person
// texts first. Only the code's SHA-256 is kept; it works for ten minutes and five wrong tries.

export const PHONE_CHECK_MINUTES = 10
export const PHONE_CHECK_TRIES = 5

const hashCode = (code: string) =>
  createHash("sha256").update(code).digest("hex")

export type PhoneCheck =
  | { status: "started"; code: string; phone: string; expiresAt: Date }
  /** Nothing to prove yet: no phone saved in Agent context, or no agent number to text. */
  | { status: "no-phone" | "no-number" }
  | { status: "verified"; phone: string }

/** A new code for the phone saved in Agent context, replacing any earlier one. */
export async function startPhoneCheck(
  db: Db,
  organizationId: string,
  userId: string,
  now: Date = new Date()
): Promise<PhoneCheck> {
  const mine = and(
    eq(agentNumber.organizationId, organizationId),
    eq(agentNumber.userId, userId)
  )
  const [row] = await db
    .select({
      number: agentNumber.number,
      verifiedPhone: agentNumber.verifiedPhone,
      phone: agentContext.phone,
    })
    .from(agentNumber)
    .leftJoin(
      agentContext,
      and(
        eq(agentContext.organizationId, agentNumber.organizationId),
        eq(agentContext.userId, agentNumber.userId)
      )
    )
    .where(mine)
    .limit(1)
  if (!row?.number) return { status: "no-number" }
  const phone = parseNumberPool(row.phone ?? "")[0]
  if (!phone) return { status: "no-phone" }
  if (row.verifiedPhone === phone) return { status: "verified", phone }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const expiresAt = new Date(now.getTime() + PHONE_CHECK_MINUTES * 60_000)
  await db
    .update(agentNumber)
    .set({
      checkPhone: phone,
      checkCodeHash: hashCode(code),
      checkExpiresAt: expiresAt,
      checkTries: 0,
    })
    .where(mine)
  return { status: "started", code, phone, expiresAt }
}

export type PhoneConfirmation =
  | { status: "verified"; organizationId: string; userId: string }
  /** From the phone being checked, but not its code (or the code ran out): the person may try again. */
  | { status: "wrong" }

/**
 * A text to an agent number that may carry a code: when it comes from the phone being checked, while that phone is
 * still the one saved, and holds the code, the phone is proved. Null for anyone else, who learns nothing.
 */
export async function confirmPhoneByText(
  db: Db,
  to: string,
  from: string,
  body: string,
  now: Date = new Date()
): Promise<PhoneConfirmation | null> {
  const number = parseNumberPool(to)[0]
  const sender = parseNumberPool(from)[0]
  if (!number || !sender) return null
  const [row] = await db
    .select({
      organizationId: agentNumber.organizationId,
      userId: agentNumber.userId,
      checkPhone: agentNumber.checkPhone,
      checkCodeHash: agentNumber.checkCodeHash,
      checkExpiresAt: agentNumber.checkExpiresAt,
      checkTries: agentNumber.checkTries,
      phone: agentContext.phone,
    })
    .from(agentNumber)
    .innerJoin(
      agentContext,
      and(
        eq(agentContext.organizationId, agentNumber.organizationId),
        eq(agentContext.userId, agentNumber.userId)
      )
    )
    .where(eq(agentNumber.number, number))
    .limit(1)
  if (
    !row?.checkCodeHash ||
    row.checkPhone !== sender ||
    parseNumberPool(row.phone)[0] !== sender
  )
    return null
  const mine = and(
    eq(agentNumber.organizationId, row.organizationId),
    eq(agentNumber.userId, row.userId)
  )
  const live =
    row.checkExpiresAt !== null &&
    row.checkExpiresAt > now &&
    row.checkTries < PHONE_CHECK_TRIES
  const codes = body.match(/\d[\d\s-]{4,}\d/g) ?? []
  const matches = codes.some(
    (code) => hashCode(code.replace(/\D/g, "")) === row.checkCodeHash
  )
  if (!live || !matches) {
    await db
      .update(agentNumber)
      .set({ checkTries: row.checkTries + 1 })
      .where(mine)
    return { status: "wrong" }
  }
  await db
    .update(agentNumber)
    .set({
      verifiedPhone: sender,
      checkPhone: null,
      checkCodeHash: null,
      checkExpiresAt: null,
      checkTries: 0,
    })
    .where(mine)
  return {
    status: "verified",
    organizationId: row.organizationId,
    userId: row.userId,
  }
}
