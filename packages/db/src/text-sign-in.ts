import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto"

import { and, eq, gt, isNull, sql } from "drizzle-orm"

import { findTextsMember } from "./agent-number.ts"
import type { Db } from "./client.ts"
import { agentNumber } from "./schema/agent-number.ts"
import { textSignIn } from "./schema/text-sign-in.ts"

// Signing in by text (A4, "text us first"). T21 signs a person in with their phone and a code it texts them; T28 asks
// them to text first. Ours texts nothing: the browser shows a code, and the person texts "SIGN IN <code>" to their own
// agent number from the phone they proved on the agent number page (G6, T6 defect). That text is the proof: the number
// says whose agent it is, the proved phone says the person holds it. The browser holds a secret no one else sees, and
// only that secret reads the answer and turns it into a session, once.

export const TEXT_SIGN_IN = {
  minutes: 10,
  /** Sign-in codes from one proved phone that match nothing, in ten minutes, before its texts stop counting. */
  misses: 5,
} as const

const sha = (value: string) => createHash("sha256").update(value).digest("hex")

export type StartedTextSignIn = {
  id: string
  secret: string
  code: string
  expiresAt: Date
}

/** A new sign-in waiting for its text: six digits no other waiting sign-in has, and the browser's secret. */
export async function startTextSignIn(
  db: Db,
  now: Date = new Date()
): Promise<StartedTextSignIn> {
  const expiresAt = new Date(now.getTime() + TEXT_SIGN_IN.minutes * 60_000)
  for (;;) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
    const taken = await db
      .select({ id: textSignIn.id })
      .from(textSignIn)
      .where(
        and(
          eq(textSignIn.codeHash, sha(code)),
          gt(textSignIn.expiresAt, now),
          isNull(textSignIn.usedAt)
        )
      )
      .limit(1)
    if (taken.length > 0) continue
    const id = randomUUID()
    const secret = randomBytes(32).toString("base64url")
    await db.insert(textSignIn).values({
      id,
      codeHash: sha(code),
      secretHash: sha(secret),
      expiresAt,
    })
    return { id, secret, code, expiresAt }
  }
}

export type TextSignInState =
  | { state: "waiting"; expiresAt: Date }
  | { state: "approved" }
  | { state: "expired" }
  | { state: "used" }
  | { state: "unknown" }

/** Where a sign-in stands, for the browser that holds its secret; anyone else learns nothing ("unknown"). */
export async function readTextSignIn(
  db: Db,
  id: string,
  secret: string,
  now: Date = new Date()
): Promise<TextSignInState> {
  const [row] = await db
    .select()
    .from(textSignIn)
    .where(eq(textSignIn.id, id))
    .limit(1)
  if (!row || row.secretHash !== sha(secret)) return { state: "unknown" }
  if (row.usedAt) return { state: "used" }
  if (row.approvedAt && row.userId) return { state: "approved" }
  if (row.expiresAt <= now) return { state: "expired" }
  return { state: "waiting", expiresAt: row.expiresAt }
}

/**
 * The person a sign-in was approved for, taken once: the row is marked used in the same statement, so two requests
 * with the secret cannot both sign in. Null when it is not approved, used, past its time or the secret is wrong.
 */
export async function takeTextSignIn(
  db: Db,
  id: string,
  secret: string,
  now: Date = new Date()
): Promise<string | null> {
  const [row] = await db
    .update(textSignIn)
    .set({ usedAt: now })
    .where(
      and(
        eq(textSignIn.id, id),
        eq(textSignIn.secretHash, sha(secret)),
        isNull(textSignIn.usedAt),
        gt(textSignIn.expiresAt, now),
        sql`${textSignIn.approvedAt} is not null`
      )
    )
    .returning({ userId: textSignIn.userId })
  return row?.userId ?? null
}

/** "SIGN IN 482913", "sign in: 482 913", "accedi 482913": the words make a stray number in a message never count. */
const SIGN_IN_TEXT =
  /^\s*(?:sign[\s-]*in|log[\s-]*in|accedi)\s*:?\s*(\d{3})[\s-]?(\d{3})\s*[.!]?\s*$/i

/** The code in a sign-in text, or null for any other message. */
export function signInCodeOf(body: string): string | null {
  const match = SIGN_IN_TEXT.exec(body)
  return match ? `${match[1]}${match[2]}` : null
}

export type TextSignInApproval =
  | { status: "approved"; userId: string; timezone: string | null }
  | { status: "unknown" }
  | { status: "blocked" }

/**
 * A text to an agent number that may approve a sign-in (A4). It counts only from the phone the number's owner proved
 * (the same check as every text Eve answers) and only with the words: null for any other text, so it goes on to Eve.
 * A code that matches nothing counts as a miss; five in ten minutes and that phone's sign-in texts stop counting for
 * the rest of the window, so guessing someone else's waiting code gets nowhere.
 */
export async function approveTextSignIn(
  db: Db,
  to: string,
  from: string,
  body: string,
  now: Date = new Date()
): Promise<TextSignInApproval | null> {
  const code = signInCodeOf(body)
  if (!code) return null
  const person = await findTextsMember(db, to, from)
  if (!person) return null
  const mine = and(
    eq(agentNumber.organizationId, person.organizationId),
    eq(agentNumber.userId, person.userId)
  )
  const [counter] = await db
    .select({
      misses: agentNumber.signInMisses,
      since: agentNumber.signInMissesSince,
    })
    .from(agentNumber)
    .where(mine)
    .limit(1)
  const windowStart = new Date(now.getTime() - TEXT_SIGN_IN.minutes * 60_000)
  const current =
    counter?.since && counter.since > windowStart ? counter.misses : 0
  if (current >= TEXT_SIGN_IN.misses) return { status: "blocked" }
  const [approved] = await db
    .update(textSignIn)
    .set({ userId: person.userId, approvedAt: now })
    .where(
      and(
        eq(textSignIn.codeHash, sha(code)),
        isNull(textSignIn.approvedAt),
        isNull(textSignIn.usedAt),
        gt(textSignIn.expiresAt, now)
      )
    )
    .returning({ id: textSignIn.id })
  if (approved) return { status: "approved", userId: person.userId, timezone: person.timezone }
  await db
    .update(agentNumber)
    .set(
      current === 0
        ? { signInMisses: 1, signInMissesSince: now }
        : { signInMisses: current + 1 }
    )
    .where(mine)
  return { status: "unknown" }
}
