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
import { agentNumber } from "./schema/agent-number.ts"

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
      record: { number: row.number, texts: row.texts, calls: row.calls },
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
    record: { number, texts: row.texts, calls: row.calls },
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
