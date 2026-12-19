import { createHash, randomBytes, randomUUID } from "node:crypto"

import { and, asc, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import {
  browserHandoff,
  browserSession,
  browserShot,
  type BrowserPromptRecord,
  type BrowserTurnRecord,
} from "./schema/browser.ts"

// Browser sessions (D1 to D3). A session is one person's: the agent's browser (a separate step) starts it from a chat
// and adds Eve's turns and screenshots; the person writes to Eve, stops it, answers its questions, and takes the
// screen over through a handoff link (D2) that works for HANDOFF_MINUTES, for them only. Every read and write is for
// one person in one workspace.

export const HANDOFF_MINUTES = 15
export const BROWSER_DEVICES = ["auto", "browser", "desktop"] as const
export type BrowserDevicePreference = (typeof BROWSER_DEVICES)[number]

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex")

const mine = (organizationId: string, userId: string, id: string) =>
  and(
    eq(browserSession.organizationId, organizationId),
    eq(browserSession.userId, userId),
    eq(browserSession.id, id)
  )

export type BrowserSessionRecord = typeof browserSession.$inferSelect & {
  shots: { id: string; label: string; takenAt: Date }[]
}

/** Starts a session for a person (the agent's browser calls this); its id. */
export async function createBrowserSession(
  db: Db,
  organizationId: string,
  userId: string,
  input: {
    title: string
    device?: "browser" | "desktop"
    /** What the chat it starts from chose (B1, `chatDevice`); auto lets Eve choose. */
    devicePreference?: BrowserDevicePreference
  }
): Promise<string> {
  const id = randomUUID()
  await db.insert(browserSession).values({
    id,
    organizationId,
    userId,
    title: String(input.title).trim().slice(0, 120) || "Browser task",
    device: input.device ?? "browser",
    devicePreference: input.devicePreference ?? "auto",
  })
  return id
}

/** The person's session with its screenshots, oldest first; null when it is not theirs. */
export async function getBrowserSession(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<BrowserSessionRecord | null> {
  const [row] = await db
    .select()
    .from(browserSession)
    .where(mine(organizationId, userId, id))
  if (!row) return null
  const shots = await db
    .select({
      id: browserShot.id,
      label: browserShot.label,
      takenAt: browserShot.takenAt,
    })
    .from(browserShot)
    .where(
      and(
        eq(browserShot.organizationId, organizationId),
        eq(browserShot.sessionId, id)
      )
    )
    .orderBy(asc(browserShot.takenAt))
  return { ...row, shots }
}

async function change(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  edit: (
    row: typeof browserSession.$inferSelect
  ) => Partial<typeof browserSession.$inferInsert> | null
): Promise<boolean> {
  const [row] = await db
    .select()
    .from(browserSession)
    .where(mine(organizationId, userId, id))
  const next = row && edit(row)
  if (!next) return false
  await db
    .update(browserSession)
    .set({ ...next, updatedAt: new Date() })
    .where(mine(organizationId, userId, id))
  return true
}

/** The person writes to Eve: their turn is added and Eve has work again. False on an empty message or another's session. */
export async function sendBrowserMessage(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  text: string,
  now: Date = new Date()
): Promise<boolean> {
  const value = String(text ?? "")
    .trim()
    .slice(0, 4000)
  if (!value) return false
  return change(db, organizationId, userId, id, (row) => ({
    turns: [
      ...row.turns,
      { role: "user", text: value, at: now.toISOString() } as BrowserTurnRecord,
    ],
    status: "working",
  }))
}

/** Stops Eve: the session waits until the person writes again. */
export async function stopBrowserSession(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<boolean> {
  return change(db, organizationId, userId, id, (row) =>
    row.status === "working" || row.status === "waiting"
      ? { status: "stopped" }
      : null
  )
}

/** Where Eve should work, before the first step. */
export async function setBrowserDevice(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  device: unknown
): Promise<boolean> {
  if (
    typeof device !== "string" ||
    !(BROWSER_DEVICES as readonly string[]).includes(device)
  )
    return false
  return change(db, organizationId, userId, id, (row) =>
    row.turns.length === 0
      ? {
          devicePreference: device as BrowserDevicePreference,
          device: device === "desktop" ? "desktop" : "browser",
        }
      : null
  )
}

/** Eve asks a question and waits (the agent's browser calls this). */
export async function askInBrowserSession(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  prompt: BrowserPromptRecord
): Promise<boolean> {
  return change(db, organizationId, userId, id, () => ({
    prompt,
    answer: null,
    status: "waiting",
  }))
}

/** The person answers Eve's question, or skips it with an empty answer; Eve has work again. */
export async function answerBrowserPrompt(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  answer: string
): Promise<boolean> {
  const value = String(answer ?? "")
    .trim()
    .slice(0, 500)
  return change(db, organizationId, userId, id, (row) => {
    if (!row.prompt || row.answer !== null) return null
    return { answer: value, status: "working" }
  })
}

/** A handoff link for the session's person; the token is shown once. Null when the session is not theirs. */
export async function createHandoff(
  db: Db,
  organizationId: string,
  userId: string,
  sessionId: string,
  input: { need: string; steps?: string[] },
  now: Date = new Date()
): Promise<{ token: string; expiresAt: Date } | null> {
  const [row] = await db
    .select({ id: browserSession.id })
    .from(browserSession)
    .where(mine(organizationId, userId, sessionId))
  if (!row) return null
  const token = randomBytes(32).toString("base64url")
  const expiresAt = new Date(now.getTime() + HANDOFF_MINUTES * 60_000)
  await db.insert(browserHandoff).values({
    tokenHash: hashToken(token),
    organizationId,
    userId,
    sessionId,
    need: String(input.need).trim().slice(0, 500),
    steps: (input.steps ?? [])
      .map((step) => String(step).slice(0, 120))
      .slice(0, 6),
    expiresAt,
    createdAt: now,
  })
  await change(db, organizationId, userId, sessionId, () => ({
    status: "waiting",
  }))
  return { token, expiresAt }
}

export type HandoffRecord = {
  sessionId: string
  title: string
  device: "browser" | "desktop"
  location: string | null
  need: string
  steps: string[]
  stage: "waiting" | "in-control" | "handed-back"
  expired: boolean
}

/** The handoff behind a link, for its person only; null when unknown or not theirs. Expired once its time is up. */
export async function getHandoff(
  db: Db,
  organizationId: string,
  userId: string,
  token: string,
  now: Date = new Date()
): Promise<HandoffRecord | null> {
  if (!token) return null
  const [row] = await db
    .select({
      sessionId: browserHandoff.sessionId,
      need: browserHandoff.need,
      steps: browserHandoff.steps,
      stage: browserHandoff.stage,
      expiresAt: browserHandoff.expiresAt,
      title: browserSession.title,
      device: browserSession.device,
      location: browserSession.location,
    })
    .from(browserHandoff)
    .innerJoin(browserSession, eq(browserSession.id, browserHandoff.sessionId))
    .where(
      and(
        eq(browserHandoff.tokenHash, hashToken(token)),
        eq(browserHandoff.organizationId, organizationId),
        eq(browserHandoff.userId, userId)
      )
    )
  if (!row) return null
  const { expiresAt, ...rest } = row
  return {
    ...rest,
    expired: rest.stage !== "handed-back" && expiresAt <= now,
  }
}

/**
 * Moves a handoff on: waiting to in control (take over), in control to handed back, after which Eve works again.
 * False when the link is not theirs, has expired, or the step is not the next one.
 */
export async function moveHandoff(
  db: Db,
  organizationId: string,
  userId: string,
  token: string,
  to: "in-control" | "handed-back",
  now: Date = new Date()
): Promise<boolean> {
  const handoff = await getHandoff(db, organizationId, userId, token, now)
  if (!handoff || handoff.expired) return false
  const from = to === "in-control" ? "waiting" : "in-control"
  if (handoff.stage !== from) return false
  await db
    .update(browserHandoff)
    .set({ stage: to })
    .where(eq(browserHandoff.tokenHash, hashToken(token)))
  if (to === "handed-back")
    await change(db, organizationId, userId, handoff.sessionId, () => ({
      status: "working",
    }))
  return true
}
