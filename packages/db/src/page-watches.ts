import { randomUUID } from "node:crypto"

import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm"

import type { Db } from "./client.ts"
import { hostOf } from "./runs.ts"
import { pageWatch, pageWatchAlert } from "./schema/page-watches.ts"

// What Eve keeps an eye on for one person (E10). Every function takes the tenant and the person that route auth
// verified: a watch is its person's own, and one of anyone else is not found. The agent (a separate step) checks each
// watch on its schedule through `recordWatchCheck`.

export const WATCH_EVERY = ["hour", "6h", "day"] as const
export type WatchEvery = (typeof WATCH_EVERY)[number]
export type PageWatchKind = "price" | "stock" | "custom"
export type PageWatchState = "active" | "triggered" | "paused" | "failing"
export const PAGE_WATCH_WHAT_MAX = 300
export const PAGE_WATCH_CONDITION_MAX = 200
export const PAGE_WATCHES_MAX = 50

export class PageWatchInputError extends Error {
  readonly code: "what" | "condition" | "every" | "limit"
  constructor(code: PageWatchInputError["code"]) {
    super(`Invalid watch ${code}`)
    this.name = "PageWatchInputError"
    this.code = code
  }
}

export type PageWatchRecord = {
  id: string
  what: string
  site: string | null
  kind: PageWatchKind
  condition: string
  every: WatchEvery
  state: PageWatchState
  last: string | null
  checkedAt: Date | null
  createdAt: Date
}

export type PageWatchAlertRecord = {
  id: string
  watchId: string
  what: string
  detail: string
  at: Date
}

const clean = (text: unknown) =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()

const PRICE =
  /[€$£¥]|\b(price|prezzo|costs?|costa|cheaper|below|under|sotto|eur|usd)\b/i
const STOCK =
  /\b(stock|in stock|back in|available|availability|disponibil\w*|restock\w*|sold out|esaurit\w*)\b/i

/** What kind of watch it is, from its words: a price, a stock level, or any other change. */
export function watchKindOf(what: string, condition: string): PageWatchKind {
  const words = `${condition} ${what}`
  if (STOCK.test(words)) return "stock"
  if (PRICE.test(words)) return "price"
  return "custom"
}

/** Sets a watch for the person; it is active from now and checked on its schedule. */
export async function createPageWatch(
  db: Db,
  organizationId: string,
  userId: string,
  input: { what: string; condition?: string; every: string },
  now: Date = new Date()
): Promise<string> {
  const what = clean(input.what)
  const condition = clean(input.condition)
  if (!what || what.length > PAGE_WATCH_WHAT_MAX)
    throw new PageWatchInputError("what")
  if (condition.length > PAGE_WATCH_CONDITION_MAX)
    throw new PageWatchInputError("condition")
  if (!(WATCH_EVERY as readonly string[]).includes(input.every))
    throw new PageWatchInputError("every")
  const mine = await db
    .select({ id: pageWatch.id })
    .from(pageWatch)
    .where(
      and(
        eq(pageWatch.organizationId, organizationId),
        eq(pageWatch.userId, userId)
      )
    )
  if (mine.length >= PAGE_WATCHES_MAX) throw new PageWatchInputError("limit")
  const id = randomUUID()
  await db.insert(pageWatch).values({
    id,
    organizationId,
    userId,
    what,
    site: hostOf(what),
    kind: watchKindOf(what, condition),
    condition,
    every: input.every as WatchEvery,
    createdAt: now,
  })
  return id
}

/** The person's watches, newest first. */
export async function listPageWatches(
  db: Db,
  organizationId: string,
  userId: string
): Promise<PageWatchRecord[]> {
  return db
    .select({
      id: pageWatch.id,
      what: pageWatch.what,
      site: pageWatch.site,
      kind: pageWatch.kind,
      condition: pageWatch.condition,
      every: pageWatch.every,
      state: pageWatch.state,
      last: pageWatch.last,
      checkedAt: pageWatch.checkedAt,
      createdAt: pageWatch.createdAt,
    })
    .from(pageWatch)
    .where(
      and(
        eq(pageWatch.organizationId, organizationId),
        eq(pageWatch.userId, userId)
      )
    )
    .orderBy(desc(pageWatch.createdAt))
}

/** The last alerts of the person's watches, newest first. */
export async function listPageWatchAlerts(
  db: Db,
  organizationId: string,
  userId: string,
  limit = 5
): Promise<PageWatchAlertRecord[]> {
  return db
    .select({
      id: pageWatchAlert.id,
      watchId: pageWatchAlert.watchId,
      what: pageWatch.what,
      detail: pageWatchAlert.detail,
      at: pageWatchAlert.at,
    })
    .from(pageWatchAlert)
    .innerJoin(pageWatch, eq(pageWatch.id, pageWatchAlert.watchId))
    .where(
      and(
        eq(pageWatch.organizationId, organizationId),
        eq(pageWatch.userId, userId)
      )
    )
    .orderBy(desc(pageWatchAlert.at))
    .limit(limit)
}

/**
 * What the agent saw on a check: the words it read, and whether the condition was met (an alert, and the watch shows
 * it triggered) or the page could not be reached (an alert, and the watch shows it failing). False when not found.
 */
export async function recordWatchCheck(
  db: Db,
  organizationId: string,
  id: string,
  check: {
    last: string
    met?: boolean
    failed?: boolean
    alert?: string
    fingerprint?: string
  },
  now: Date = new Date()
): Promise<boolean> {
  const state: PageWatchState = check.failed
    ? "failing"
    : check.met
      ? "triggered"
      : "active"
  const updated = await db
    .update(pageWatch)
    .set({
      last: clean(check.last).slice(0, 200),
      checkedAt: now,
      state,
      ...(check.fingerprint !== undefined
        ? { fingerprint: check.fingerprint.slice(0, 128) }
        : {}),
    })
    .where(
      and(
        eq(pageWatch.organizationId, organizationId),
        eq(pageWatch.id, id),
        inArray(pageWatch.state, ["active", "triggered", "failing"])
      )
    )
    .returning({ id: pageWatch.id })
  if (!updated.length) return false
  if ((check.met || check.failed) && check.alert)
    await db.insert(pageWatchAlert).values({
      id: randomUUID(),
      watchId: id,
      detail: clean(check.alert).slice(0, 300),
      at: now,
    })
  return true
}

/** How long a watch waits between checks. */
export const WATCH_EVERY_MS: Record<WatchEvery, number> = {
  hour: 60 * 60_000,
  "6h": 6 * 60 * 60_000,
  day: 24 * 60 * 60_000,
}

export type PageWatchDue = {
  id: string
  organizationId: string
  userId: string
  what: string
  kind: PageWatchKind
  condition: string
  state: PageWatchState
  last: string | null
  fingerprint: string | null
}

/**
 * The watches of every workspace whose time has come (the agent's schedule, E10): on a page (`site` set), not paused,
 * never checked or checked longer ago than their interval; the oldest first, at most `limit`.
 */
export async function watchesDue(
  db: Db,
  now: Date = new Date(),
  limit = 50
): Promise<PageWatchDue[]> {
  const rows = await db
    .select({
      id: pageWatch.id,
      organizationId: pageWatch.organizationId,
      userId: pageWatch.userId,
      what: pageWatch.what,
      kind: pageWatch.kind,
      condition: pageWatch.condition,
      state: pageWatch.state,
      last: pageWatch.last,
      fingerprint: pageWatch.fingerprint,
      every: pageWatch.every,
      checkedAt: pageWatch.checkedAt,
    })
    .from(pageWatch)
    .where(
      and(
        isNotNull(pageWatch.site),
        inArray(pageWatch.state, ["active", "triggered", "failing"]),
        or(
          isNull(pageWatch.checkedAt),
          lt(pageWatch.checkedAt, new Date(now.getTime() - WATCH_EVERY_MS.hour))
        )
      )
    )
    .orderBy(sql`${pageWatch.checkedAt} asc nulls first`)
    .limit(limit * 4)
  return rows
    .filter(
      (row) =>
        !row.checkedAt ||
        now.getTime() - row.checkedAt.getTime() >= WATCH_EVERY_MS[row.every]
    )
    .slice(0, limit)
    .map(({ every: _every, checkedAt: _checkedAt, ...row }) => row)
}
