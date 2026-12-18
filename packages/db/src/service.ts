import { randomUUID } from "node:crypto"

import { and, desc, eq, gte, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import { organization } from "./schema/auth.ts"
import { apiRequestDay, serviceCheck } from "./schema/service.ts"

// The workspace's service (E12): its checks and the calls its API answered. Every function takes the tenant that route
// auth verified.

/** An answer slower than this is slow. */
export const SERVICE_SLOW_MS = 800
/** A check newer than this is fresh: the page does not check again. */
export const SERVICE_CHECK_EVERY_MS = 5 * 60_000

export type ServiceCheckRecord = {
  id: string
  at: Date
  latencyMs: number | null
  result: "ok" | "slow" | "failed"
}

export async function recordServiceCheck(
  db: Db,
  organizationId: string,
  latencyMs: number | null,
  now: Date = new Date()
): Promise<ServiceCheckRecord> {
  const record: ServiceCheckRecord = {
    id: randomUUID(),
    at: now,
    latencyMs: latencyMs === null ? null : Math.max(0, Math.round(latencyMs)),
    result:
      latencyMs === null
        ? "failed"
        : latencyMs >= SERVICE_SLOW_MS
          ? "slow"
          : "ok",
  }
  await db.insert(serviceCheck).values({ organizationId, ...record })
  return record
}

/**
 * The workspaces whose last check is old enough for the agent's schedule to check again (E12): none in the last
 * `SERVICE_CHECK_EVERY_MS` less a minute, so a page that just checked is not checked twice.
 */
export async function workspacesDueForCheck(
  db: Db,
  now: Date = new Date(),
  limit = 500
): Promise<string[]> {
  const fresh = new Date(now.getTime() - SERVICE_CHECK_EVERY_MS + 60_000)
  const rows = await db
    .select({ id: organization.id })
    .from(organization)
    .where(
      sql`not exists (select 1 from ${serviceCheck} where ${serviceCheck.organizationId} = ${organization.id} and ${serviceCheck.at} > ${fresh})`
    )
    .orderBy(organization.id)
    .limit(limit)
  return rows.map((row) => row.id)
}

/** The checks of the last 30 days, newest first. */
export async function listServiceChecks(
  db: Db,
  organizationId: string,
  now: Date = new Date()
): Promise<ServiceCheckRecord[]> {
  return db
    .select({
      id: serviceCheck.id,
      at: serviceCheck.at,
      latencyMs: serviceCheck.latencyMs,
      result: serviceCheck.result,
    })
    .from(serviceCheck)
    .where(
      and(
        eq(serviceCheck.organizationId, organizationId),
        gte(serviceCheck.at, new Date(now.getTime() - 30 * 24 * 3600_000))
      )
    )
    .orderBy(desc(serviceCheck.at))
}

export type ServiceFigures = {
  /** Answered over all checks of 30 days, 0 to 1; null without checks. */
  uptime: number | null
  /** The 95th percentile of the last hour's answer times; null without one. */
  p95Ms: number | null
}

export function serviceFigures(
  checks: ServiceCheckRecord[],
  now: Date = new Date()
): ServiceFigures {
  const hourAgo = now.getTime() - 3600_000
  const times = checks
    .filter((c) => c.at.getTime() >= hourAgo && c.latencyMs !== null)
    .map((c) => c.latencyMs!)
    .sort((a, b) => a - b)
  return {
    uptime: checks.length
      ? checks.filter((c) => c.result !== "failed").length / checks.length
      : null,
    p95Ms: times.length
      ? times[Math.min(times.length - 1, Math.ceil(times.length * 0.95) - 1)]!
      : null,
  }
}

const dayOf = (now: Date) => now.toISOString().slice(0, 10)

/** Counts a call the workspace's API answered. */
export async function countApiRequest(
  db: Db,
  organizationId: string,
  now: Date = new Date()
): Promise<void> {
  await db
    .insert(apiRequestDay)
    .values({ organizationId, day: dayOf(now), count: 1 })
    .onConflictDoUpdate({
      target: [apiRequestDay.organizationId, apiRequestDay.day],
      set: { count: sql`${apiRequestDay.count} + 1` },
    })
}

export async function apiRequestsToday(
  db: Db,
  organizationId: string,
  now: Date = new Date()
): Promise<number> {
  const [row] = await db
    .select({ count: apiRequestDay.count })
    .from(apiRequestDay)
    .where(
      and(
        eq(apiRequestDay.organizationId, organizationId),
        eq(apiRequestDay.day, dayOf(now))
      )
    )
  return row?.count ?? 0
}

export type Statistics = {
  count: number
  mean: number
  median: number
  min: number
  max: number
  stdDev: number
}

export const STATISTICS_MAX_VALUES = 10_000

/** The figures of a list of numbers (the population's spread); null when there is none or one is not a number. */
export function statisticsOf(values: unknown): Statistics | null {
  if (!Array.isArray(values) || !values.length) return null
  if (values.length > STATISTICS_MAX_VALUES) return null
  if (!values.every((v) => typeof v === "number" && Number.isFinite(v)))
    return null
  const sorted = [...(values as number[])].sort((a, b) => a - b)
  const count = sorted.length
  const mean = sorted.reduce((sum, v) => sum + v, 0) / count
  const middle = Math.floor(count / 2)
  const round = (v: number) => Math.round(v * 100) / 100
  return {
    count,
    mean: round(mean),
    median: round(
      count % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
    ),
    min: sorted[0]!,
    max: sorted[count - 1]!,
    stdDev: round(
      Math.sqrt(sorted.reduce((sum, v) => sum + (v - mean) ** 2, 0) / count)
    ),
  }
}
