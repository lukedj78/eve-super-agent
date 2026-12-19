import { createHash, randomBytes, randomUUID } from "node:crypto"

import { and, asc, desc, eq, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import {
  browserHandoff,
  browserSession,
  browserShot,
  type BrowserPromptRecord,
  type BrowserStepRecord,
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
  /** `image`: the shot has its picture (the agent's browser keeps one; the boards' sessions have none). */
  shots: { id: string; label: string; takenAt: Date; image: boolean }[]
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
    chatSessionId?: string | null
    status?: "working" | "stopped"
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
    chatSessionId: input.chatSessionId ?? null,
    status: input.status ?? "stopped",
  })
  return id
}

/** The person's latest browser task started from this chat, or null. */
export async function browserSessionOfChat(
  db: Db,
  organizationId: string,
  userId: string,
  chatSessionId: string
): Promise<typeof browserSession.$inferSelect | null> {
  const [row] = await db
    .select()
    .from(browserSession)
    .where(
      and(
        eq(browserSession.organizationId, organizationId),
        eq(browserSession.userId, userId),
        eq(browserSession.chatSessionId, chatSessionId)
      )
    )
    .orderBy(desc(browserSession.createdAt))
    .limit(1)
  return row ?? null
}

/** What the agent's browser changes on a task as it works (the agent calls this, for the task's person). */
export type BrowserProgress = {
  /** A step to add to Eve's current turn (a new turn when the person wrote last). */
  step?: BrowserStepRecord
  /** Words for Eve's current turn. */
  text?: string
  location?: string
  status?: "working" | "waiting" | "done" | "stopped"
  remote?: { remoteId: string | null; liveUrl: string | null }
  approved?: boolean
}

export async function updateBrowserTask(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  progress: BrowserProgress,
  now: Date = new Date()
): Promise<boolean> {
  return change(db, organizationId, userId, id, (row) => {
    const next: Partial<typeof browserSession.$inferInsert> = {}
    if (progress.step || progress.text) {
      const turns = [...row.turns]
      const last = turns.at(-1)
      const turn =
        last?.role === "eve"
          ? { ...last, at: now.toISOString() }
          : { role: "eve" as const, at: now.toISOString() }
      if (progress.step)
        turn.steps = [
          // A step that was running when the next one starts has finished.
          ...(turn.steps ?? []).map((step) =>
            step.status === "running"
              ? { ...step, status: "done" as const }
              : step
          ),
          { ...progress.step, label: progress.step.label.slice(0, 200) },
        ].slice(-40)
      if (progress.text) turn.text = progress.text.slice(0, 4000)
      if (last?.role === "eve") turns[turns.length - 1] = turn
      else turns.push(turn)
      next.turns = turns
    }
    if (progress.location !== undefined)
      next.location = progress.location.slice(0, 500)
    if (progress.status) next.status = progress.status
    if (progress.remote) {
      next.remoteId = progress.remote.remoteId
      next.liveUrl = progress.remote.liveUrl
    }
    if (progress.approved !== undefined) next.approved = progress.approved
    return next
  })
}

/** Keeps a screenshot of a task (a JPEG up to 600 KB); its id. */
export async function addBrowserShot(
  db: Db,
  organizationId: string,
  sessionId: string,
  label: string,
  image: Uint8Array | null,
  now: Date = new Date()
): Promise<string> {
  const id = randomUUID()
  await db.insert(browserShot).values({
    id,
    organizationId,
    sessionId,
    label: String(label).trim().slice(0, 120) || "Screenshot",
    image: image && image.byteLength <= 600 * 1024 ? image : null,
    takenAt: now,
  })
  return id
}

/** A screenshot's picture, for the task's person only; null otherwise or when it has none. */
export async function getBrowserShotImage(
  db: Db,
  organizationId: string,
  userId: string,
  shotId: string
): Promise<Uint8Array | null> {
  const [row] = await db
    .select({ image: browserShot.image })
    .from(browserShot)
    .innerJoin(browserSession, eq(browserSession.id, browserShot.sessionId))
    .where(
      and(
        eq(browserShot.organizationId, organizationId),
        eq(browserShot.id, shotId),
        eq(browserSession.organizationId, organizationId),
        eq(browserSession.userId, userId)
      )
    )
  return row?.image ?? null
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
      image: sql<boolean>`${browserShot.image} is not null`,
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
  /** The agent's browser: the live screen to drive, and the chat Eve works in (told when the person hands back). */
  liveUrl: string | null
  chatSessionId: string | null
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
      liveUrl: browserSession.liveUrl,
      chatSessionId: browserSession.chatSessionId,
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
