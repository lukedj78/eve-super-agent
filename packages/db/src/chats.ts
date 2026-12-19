import { createHash, randomBytes } from "node:crypto"

import { and, desc, eq, gte, isNull, sql, type SQL } from "drizzle-orm"

import type { Db } from "./client.ts"
import { user } from "./schema/auth.ts"
import { chatConversation, chatShare, type SharedTurn } from "./schema/chats.ts"

// Conversations with Eve (B17) and their read-only shared copies (B14). The web records its own chats as they start
// and as the person writes; the agent (a separate step) records the channels' conversations and the usage of every
// one. A copy is shared with the workspace by a link whose token the server keeps only as a hash: only signed-in
// people of the same workspace open it, and stopping the share keeps the row so the link can say so.

export const CHAT_TITLE_LENGTH = 80
export const CHAT_CHANNELS = [
  "web",
  "slack",
  "voice",
  "phone",
  "email",
] as const
export type ChatChannel = (typeof CHAT_CHANNELS)[number]
export const isChatChannel = (value: unknown): value is ChatChannel =>
  typeof value === "string" &&
  (CHAT_CHANNELS as readonly string[]).includes(value)

/** Where Eve works in a chat (B1): auto lets Eve choose; the agent's browser reads it with `chatDevice`. */
export const CHAT_DEVICES = ["auto", "browser", "desktop"] as const
export type ChatDevice = (typeof CHAT_DEVICES)[number]
export const isChatDevice = (value: unknown): value is ChatDevice =>
  typeof value === "string" &&
  (CHAT_DEVICES as readonly string[]).includes(value)

const clean = (text: unknown, max: number) =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)

/**
 * Records the person's web chat: added the first time, its title kept from its first message, the count of what they
 * sent raised by one when `sent`. Its device is kept from the first time one is given (B1: fixed after the first
 * message). False when the id belongs to someone else, or another workspace.
 */
export async function recordChat(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  change: {
    title?: string
    sent?: boolean
    channel?: ChatChannel
    device?: ChatDevice
  },
  now: Date = new Date()
): Promise<boolean> {
  const title = clean(change.title, CHAT_TITLE_LENGTH)
  const sent = change.sent ? 1 : 0
  const device = isChatDevice(change.device) ? change.device : null
  const written = await db
    .insert(chatConversation)
    .values({
      id: clean(id, 200),
      organizationId,
      userId,
      title,
      ...(change.channel ? { channel: change.channel } : {}),
      ...(device ? { device } : {}),
      messages: sent,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: chatConversation.id,
      set: {
        title: sql`case when ${chatConversation.title} = '' then ${title} else ${chatConversation.title} end`,
        messages: sql`${chatConversation.messages} + ${sent}`,
        device: sql`coalesce(${chatConversation.device}, ${device})`,
        updatedAt: sent ? now : sql`${chatConversation.updatedAt}`,
      },
      setWhere: and(
        eq(chatConversation.organizationId, organizationId),
        eq(chatConversation.userId, userId)
      ),
    })
    .returning({ id: chatConversation.id })
  return written.length > 0
}

/**
 * Where Eve works in the person's chat (B1), for the agent's browser as it starts a session from that chat. Auto when
 * the chat never chose, is someone else's or is not recorded yet.
 */
export async function chatDevice(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<ChatDevice> {
  return (await chosenChatDevice(db, organizationId, userId, id)) ?? "auto"
}

/** The device the person's chat chose, or null when it never offered the choice (for the composer, B1). */
export async function chosenChatDevice(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<ChatDevice | null> {
  const [row] = await db
    .select({ device: chatConversation.device })
    .from(chatConversation)
    .where(
      and(
        eq(chatConversation.organizationId, organizationId),
        eq(chatConversation.userId, userId),
        eq(chatConversation.id, id)
      )
    )
    .limit(1)
  return row?.device ?? null
}

export type ChatRecord = {
  id: string
  userId: string
  title: string
  channel: ChatChannel
  person: string
  messages: number
  tokens: number | null
  costMicros: number | null
  updatedAt: Date
}

export type ChatTotals = {
  conversations: number
  messages: number
  tokens: number
  costMicros: number
}

/** Whose conversations: one person's, or (for owners and admins) the whole workspace's. */
export type ChatScope = { organizationId: string; userId: string | null }

const scoped = (scope: ChatScope, extra: (SQL | undefined)[] = []) =>
  and(
    eq(chatConversation.organizationId, scope.organizationId),
    scope.userId ? eq(chatConversation.userId, scope.userId) : undefined,
    ...extra
  )

/** The conversations in scope, the latest first, on one channel or all. */
export async function listChats(
  db: Db,
  scope: ChatScope,
  channel: ChatChannel | "all" = "all",
  limit = 500
): Promise<ChatRecord[]> {
  return db
    .select({
      id: chatConversation.id,
      userId: chatConversation.userId,
      title: chatConversation.title,
      channel: chatConversation.channel,
      person: user.name,
      messages: chatConversation.messages,
      tokens: chatConversation.tokens,
      costMicros: chatConversation.costMicros,
      updatedAt: chatConversation.updatedAt,
    })
    .from(chatConversation)
    .innerJoin(user, eq(user.id, chatConversation.userId))
    .where(
      scoped(scope, [
        channel === "all" ? undefined : eq(chatConversation.channel, channel),
      ])
    )
    .orderBy(desc(chatConversation.updatedAt))
    .limit(limit)
}

/** What the conversations in scope added up to since a moment (the start of the month on the page). */
export async function chatTotals(
  db: Db,
  scope: ChatScope,
  since: Date
): Promise<ChatTotals> {
  const [row] = await db
    .select({
      conversations: sql<number>`count(*)`,
      messages: sql<number>`coalesce(sum(${chatConversation.messages}), 0)`,
      tokens: sql<number>`coalesce(sum(${chatConversation.tokens}), 0)`,
      costMicros: sql<number>`coalesce(sum(${chatConversation.costMicros}), 0)`,
    })
    .from(chatConversation)
    .where(scoped(scope, [gte(chatConversation.updatedAt, since)]))
  return {
    conversations: Number(row?.conversations ?? 0),
    messages: Number(row?.messages ?? 0),
    tokens: Number(row?.tokens ?? 0),
    costMicros: Number(row?.costMicros ?? 0),
  }
}

/** A conversation of the workspace, with whose it is: for a session link opened by a colleague (B4). */
export async function getChat(
  db: Db,
  organizationId: string,
  id: string
): Promise<{
  id: string
  userId: string
  owner: string
  title: string
  createdAt: Date
} | null> {
  const [row] = await db
    .select({
      id: chatConversation.id,
      userId: chatConversation.userId,
      owner: user.name,
      title: chatConversation.title,
      createdAt: chatConversation.createdAt,
    })
    .from(chatConversation)
    .innerJoin(user, eq(user.id, chatConversation.userId))
    .where(
      and(
        eq(chatConversation.organizationId, organizationId),
        eq(chatConversation.id, id)
      )
    )
  return row ?? null
}

const hashOf = (token: string) =>
  createHash("sha256").update(token).digest("hex")

const MAX_TURNS = 200
const MAX_TEXT = 20_000

/** The turns as they may be kept: known shapes only, each text bounded. */
function cleanTurns(turns: unknown): SharedTurn[] {
  if (!Array.isArray(turns)) return []
  const kept: SharedTurn[] = []
  for (const turn of turns.slice(0, MAX_TURNS)) {
    if (turn?.role === "user") {
      const files = Array.isArray(turn.files)
        ? turn.files
            .slice(0, 20)
            .map((f: { name?: unknown; type?: unknown; size?: unknown }) => ({
              name: clean(f?.name, 200),
              type: clean(f?.type, 100),
              ...(typeof f?.size === "number" ? { size: f.size } : {}),
            }))
        : []
      const text = String(turn.text ?? "").slice(0, MAX_TEXT)
      if (text.trim() || files.length)
        kept.push({ role: "user", text, ...(files.length ? { files } : {}) })
    } else if (turn?.role === "assistant" && Array.isArray(turn.text)) {
      const text = turn.text
        .map((t: unknown) => String(t ?? "").slice(0, MAX_TEXT))
        .filter((t: string) => t.trim())
        .slice(0, 50)
      if (text.length) kept.push({ role: "assistant", text })
    }
  }
  return kept
}

/**
 * Shares a read-only copy of the person's own conversation with the workspace, replacing any copy still shared; the
 * token for the link, shown once. Null when the conversation is not theirs or there is nothing to share.
 */
export async function shareChat(
  db: Db,
  organizationId: string,
  userId: string,
  conversationId: string,
  title: string,
  turns: unknown,
  now: Date = new Date()
): Promise<string | null> {
  const kept = cleanTurns(turns)
  if (!kept.length) return null
  const [own] = await db
    .select({ id: chatConversation.id })
    .from(chatConversation)
    .where(
      and(
        eq(chatConversation.organizationId, organizationId),
        eq(chatConversation.userId, userId),
        eq(chatConversation.id, conversationId)
      )
    )
  if (!own) return null
  await stopSharingChat(db, organizationId, userId, conversationId, now)
  const token = randomBytes(24).toString("base64url")
  await db.insert(chatShare).values({
    tokenHash: hashOf(token),
    organizationId,
    conversationId,
    sharedBy: userId,
    title:
      clean(title, CHAT_TITLE_LENGTH) ||
      clean(kept[0]?.text, CHAT_TITLE_LENGTH),
    turns: kept,
    createdAt: now,
  })
  return token
}

/** Stops sharing the person's copies of a conversation; how many were stopped. */
export async function stopSharingChat(
  db: Db,
  organizationId: string,
  userId: string,
  conversationId: string,
  now: Date = new Date()
): Promise<number> {
  const stopped = await db
    .update(chatShare)
    .set({ revokedAt: now })
    .where(
      and(
        eq(chatShare.organizationId, organizationId),
        eq(chatShare.sharedBy, userId),
        eq(chatShare.conversationId, conversationId),
        isNull(chatShare.revokedAt)
      )
    )
    .returning({ tokenHash: chatShare.tokenHash })
  return stopped.length
}

/** Whether the person shares a copy of this conversation now. */
export async function isChatShared(
  db: Db,
  organizationId: string,
  userId: string,
  conversationId: string
): Promise<boolean> {
  const [row] = await db
    .select({ tokenHash: chatShare.tokenHash })
    .from(chatShare)
    .where(
      and(
        eq(chatShare.organizationId, organizationId),
        eq(chatShare.sharedBy, userId),
        eq(chatShare.conversationId, conversationId),
        isNull(chatShare.revokedAt)
      )
    )
    .limit(1)
  return Boolean(row)
}

export type SharedCopyRecord = {
  title: string
  sharedBy: string
  sharedOn: Date
  turns: SharedTurn[]
  stopped: boolean
}

/** The copy a link opens, for someone in the workspace it was shared in; null otherwise. */
export async function getSharedChat(
  db: Db,
  organizationId: string,
  token: string
): Promise<SharedCopyRecord | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null
  const [row] = await db
    .select({
      title: chatShare.title,
      sharedBy: user.name,
      sharedOn: chatShare.createdAt,
      turns: chatShare.turns,
      revokedAt: chatShare.revokedAt,
    })
    .from(chatShare)
    .innerJoin(user, eq(user.id, chatShare.sharedBy))
    .where(
      and(
        eq(chatShare.tokenHash, hashOf(token)),
        eq(chatShare.organizationId, organizationId)
      )
    )
  if (!row) return null
  return {
    title: row.title,
    sharedBy: row.sharedBy,
    sharedOn: row.sharedOn,
    turns: row.revokedAt ? [] : row.turns,
    stopped: row.revokedAt !== null,
  }
}

/**
 * The agent's record of a conversation (B17, B4): its usage so far (tokens and estimated cost, totals for the whole
 * conversation) and, for a channel's conversation the web never saw, the row itself with its channel and title. Never
 * moves a conversation to another person or workspace: an id that is someone else's is left as it is (false).
 */
export async function recordChatUsage(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  usage: {
    channel: ChatChannel
    title?: string
    tokens: number
    costMicros: number | null
    /** The messages the person sent so far, when no one else counts them (the web and Slack do). */
    messages?: number
  },
  now: Date = new Date()
): Promise<boolean> {
  const title = clean(usage.title, CHAT_TITLE_LENGTH)
  const tokens = Math.max(0, Math.round(usage.tokens))
  const cost =
    usage.costMicros === null ? null : Math.max(0, Math.round(usage.costMicros))
  const sent = Math.max(0, Math.round(usage.messages ?? 0))
  const written = await db
    .insert(chatConversation)
    .values({
      id: clean(id, 200),
      organizationId,
      userId,
      title,
      channel: usage.channel,
      messages: sent,
      tokens,
      costMicros: cost,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: chatConversation.id,
      set: {
        title: sql`case when ${chatConversation.title} = '' then ${title} else ${chatConversation.title} end`,
        tokens,
        costMicros: cost,
        // The web and Slack count their own messages as they arrive; for another channel the agent gives the count.
        ...(usage.messages === undefined ? {} : { messages: sent }),
        updatedAt: now,
      },
      setWhere: and(
        eq(chatConversation.organizationId, organizationId),
        eq(chatConversation.userId, userId)
      ),
    })
    .returning({ id: chatConversation.id })
  return written.length > 0
}
