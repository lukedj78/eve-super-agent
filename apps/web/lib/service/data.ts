import "server-only"

import {
  apiRequestsToday,
  getDb,
  listServiceChecks,
  recordServiceCheck,
  SERVICE_CHECK_EVERY_MS,
  serviceFigures,
  type ServiceCheckRecord,
} from "@eve-super-agent/db"
import { sql } from "drizzle-orm"
import { getFormatter } from "next-intl/server"

import type {
  ServiceCheck,
  ServiceStatus,
} from "@/components/screens/work/e12-service-status"
import { getSessionTenant } from "@/lib/session"
import { getWhen } from "@/lib/when"

import packageJson from "../../package.json" with { type: "json" }

// The workspace's service (E12): the app's database and Eve's agent service behind it. The page checks them when the
// last check is older than five minutes (the agent's schedule, `agent/schedules/service-check.ts`, checks in between),
// and reads the figures of the checks it keeps.

const TIMEOUT_MS = 5000

/** The app's own address, from the configuration only (never from the request, so a check cannot be sent elsewhere). */
function appOrigin(): string {
  return (
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : `http://localhost:${process.env.PORT ?? 3000}`)
  )
}

/** One check: the database answers and the agent says it is ready. Null latency when either does not. */
async function check(): Promise<{ latencyMs: number | null; waking: boolean }> {
  const started = performance.now()
  try {
    await getDb().execute(sql`select 1`)
    const answer = await fetch(new URL("/eve/v1/health", appOrigin()), {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = (await answer.json().catch(() => null)) as {
      status?: string
    } | null
    const latencyMs = performance.now() - started
    if (answer.ok && body?.status === "ready")
      return { latencyMs, waking: false }
    // It answered, but is not ready yet: it is starting.
    if (body?.status) return { latencyMs: null, waking: true }
    return { latencyMs: null, waking: false }
  } catch {
    return { latencyMs: null, waking: false }
  }
}

export type ServicePage = {
  status: ServiceStatus
  checks: ServiceCheck[]
  waking: boolean
}

export async function getServicePage(): Promise<ServicePage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const now = new Date()
  let checks = await listServiceChecks(db, tenant.organizationId, now)
  let waking = false
  if (
    !checks[0] ||
    now.getTime() - checks[0].at.getTime() >= SERVICE_CHECK_EVERY_MS
  ) {
    const fresh = await check()
    waking = fresh.waking
    if (!waking) {
      const record: ServiceCheckRecord = await recordServiceCheck(
        db,
        tenant.organizationId,
        fresh.latencyMs,
        now
      )
      checks = [record, ...checks]
    }
  }
  const [format, when, requests] = await Promise.all([
    getFormatter(),
    getWhen(),
    apiRequestsToday(db, tenant.organizationId, now),
  ])
  const figures = serviceFigures(checks, now)
  const last = checks[0]
  const ms = (value: number) => `${format.number(value)} ms`
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7)
  const builtAt = process.env.EVE_BUILT_AT
    ? new Date(process.env.EVE_BUILT_AT)
    : null
  return {
    waking,
    status: {
      health:
        !last || last.result === "failed"
          ? "down"
          : last.result === "slow"
            ? "slow"
            : "healthy",
      checkedAt: last ? format.relativeTime(last.at, now) : "–",
      version: `v${packageJson.version}${sha ? ` · ${sha}` : ""}`,
      deployedOn:
        builtAt && !Number.isNaN(builtAt.getTime())
          ? when(builtAt, { day: true })
          : "–",
      uptime:
        figures.uptime === null
          ? "–"
          : format.number(figures.uptime, {
              style: "percent",
              maximumFractionDigits: 2,
            }),
      latencyP95: figures.p95Ms === null ? "–" : ms(figures.p95Ms),
      requestsToday: format.number(requests),
    },
    checks: checks.slice(0, 6).map((c) => ({
      id: c.id,
      at: when(c.at),
      latency: c.latencyMs === null ? "–" : ms(c.latencyMs),
      result: c.result,
    })),
  }
}
