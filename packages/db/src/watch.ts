import { randomUUID } from "node:crypto"

import { and, asc, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { watchedChannel, watchSettings } from "./schema/watch.ts"

// Watched channels and runbook defaults (H10). A channel is a Slack channel name (lowercase letters, digits, - and _,
// up to 80, as Slack allows), kept with the #; how far Eve may go is per channel, read only by default. The defaults:
// investigate and post the evidence, collect everything, quiet from 22:00 to 07:00, close the thread on resolve.

export const WATCH_MODES = ["off", "watch", "draft", "reply"] as const
export type WatchModeId = (typeof WATCH_MODES)[number]
export const ON_ALERT = ["summarise", "investigate", "page"] as const
export const EVIDENCE = ["logs", "deploys", "metrics", "incidents"] as const
export type Evidence = (typeof EVIDENCE)[number]

export type WatchDefaults = {
  onAlert: (typeof ON_ALERT)[number]
  collect: Evidence[]
  quietFrom: string
  quietTo: string
  closeOnResolve: boolean
}

export const DEFAULT_WATCH: WatchDefaults = {
  onAlert: "investigate",
  collect: [...EVIDENCE],
  quietFrom: "22:00",
  quietTo: "07:00",
  closeOnResolve: true,
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const isIn =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === "string" && (list as readonly string[]).includes(value)
export const isWatchMode = isIn(WATCH_MODES)
const isOnAlert = isIn(ON_ALERT)
const isEvidence = isIn(EVIDENCE)

export class WatchInputError extends Error {
  readonly field: "name" | "purpose" | "duplicate" | "time"
  constructor(field: "name" | "purpose" | "duplicate" | "time") {
    super(`Watch: invalid ${field}`)
    this.field = field
  }
}

/** A Slack channel's name as kept: lowercase, with its #; null when Slack would not allow it. */
export function channelName(raw: string): string | null {
  const name = String(raw ?? "")
    .trim()
    .replace(/^#/, "")
    .toLowerCase()
  return /^[a-z0-9][a-z0-9_-]{0,79}$/.test(name) ? `#${name}` : null
}

export type WatchedChannelRecord = {
  id: string
  name: string
  purpose: string
  mode: WatchModeId
}

export async function listWatchedChannels(
  db: Db,
  organizationId: string
): Promise<WatchedChannelRecord[]> {
  return db
    .select({
      id: watchedChannel.id,
      name: watchedChannel.name,
      purpose: watchedChannel.purpose,
      mode: watchedChannel.mode,
    })
    .from(watchedChannel)
    .where(eq(watchedChannel.organizationId, organizationId))
    .orderBy(asc(watchedChannel.name))
}

/** Starts watching a channel, read only; throws WatchInputError for a name Slack would refuse or one already listed. */
export async function watchChannel(
  db: Db,
  organizationId: string,
  userId: string,
  input: { name: string; purpose: string }
): Promise<WatchedChannelRecord> {
  const name = channelName(input.name)
  if (!name) throw new WatchInputError("name")
  const purpose = String(input.purpose ?? "").trim()
  if (purpose.length > 120) throw new WatchInputError("purpose")
  const row = {
    id: randomUUID(),
    organizationId,
    name,
    purpose,
    mode: "watch" as const,
    createdBy: userId,
  }
  const inserted = await db
    .insert(watchedChannel)
    .values(row)
    .onConflictDoNothing()
    .returning({ id: watchedChannel.id })
  if (!inserted.length) throw new WatchInputError("duplicate")
  return { id: row.id, name, purpose, mode: "watch" }
}

/** Sets how far Eve may go in a channel; answers the channel's name and mode before, or null when there is none. */
export async function setWatchMode(
  db: Db,
  organizationId: string,
  id: string,
  mode: WatchModeId
): Promise<{ name: string; before: WatchModeId } | null> {
  if (!isWatchMode(mode)) throw new Error(`Unknown mode: ${String(mode)}`)
  const where = and(
    eq(watchedChannel.organizationId, organizationId),
    eq(watchedChannel.id, id)
  )
  const [row] = await db
    .select({ name: watchedChannel.name, mode: watchedChannel.mode })
    .from(watchedChannel)
    .where(where)
    .limit(1)
  if (!row) return null
  await db.update(watchedChannel).set({ mode }).where(where)
  return { name: row.name, before: row.mode }
}

export async function getWatchDefaults(
  db: Db,
  organizationId: string
): Promise<WatchDefaults> {
  const [row] = await db
    .select()
    .from(watchSettings)
    .where(eq(watchSettings.organizationId, organizationId))
    .limit(1)
  return {
    onAlert: isOnAlert(row?.onAlert) ? row.onAlert : DEFAULT_WATCH.onAlert,
    collect: Array.isArray(row?.collect)
      ? EVIDENCE.filter((item) => row.collect!.includes(item))
      : DEFAULT_WATCH.collect,
    quietFrom:
      row?.quietFrom && TIME.test(row.quietFrom)
        ? row.quietFrom
        : DEFAULT_WATCH.quietFrom,
    quietTo:
      row?.quietTo && TIME.test(row.quietTo)
        ? row.quietTo
        : DEFAULT_WATCH.quietTo,
    closeOnResolve: row?.closeOnResolve ?? DEFAULT_WATCH.closeOnResolve,
  }
}

/** Changes some of the defaults; throws on a value the page does not offer. */
export async function setWatchDefaults(
  db: Db,
  organizationId: string,
  updatedBy: string,
  change: Partial<WatchDefaults>
): Promise<WatchDefaults> {
  const next: Partial<typeof watchSettings.$inferInsert> = {}
  if (change.onAlert !== undefined) {
    if (!isOnAlert(change.onAlert)) throw new Error("Unknown alert choice")
    next.onAlert = change.onAlert
  }
  if (change.collect !== undefined) {
    if (!Array.isArray(change.collect) || !change.collect.every(isEvidence))
      throw new Error("Unknown evidence")
    next.collect = EVIDENCE.filter((item) => change.collect!.includes(item))
  }
  if (change.quietFrom !== undefined || change.quietTo !== undefined) {
    if (
      (change.quietFrom !== undefined && !TIME.test(change.quietFrom)) ||
      (change.quietTo !== undefined && !TIME.test(change.quietTo))
    )
      throw new WatchInputError("time")
    if (change.quietFrom !== undefined) next.quietFrom = change.quietFrom
    if (change.quietTo !== undefined) next.quietTo = change.quietTo
  }
  if (change.closeOnResolve !== undefined)
    next.closeOnResolve = Boolean(change.closeOnResolve)
  await db
    .insert(watchSettings)
    .values({ organizationId, ...next, updatedBy })
    .onConflictDoUpdate({
      target: watchSettings.organizationId,
      set: { ...next, updatedBy },
    })
  return getWatchDefaults(db, organizationId)
}
