import { randomUUID } from "node:crypto"

import { and, desc, eq, inArray, type SQL } from "drizzle-orm"

import type { Db } from "./client.ts"
import { user } from "./schema/auth.ts"
import { agentRun, type RunEventRecord } from "./schema/runs.ts"

// Eve's browser runs (E13). The agent's browser (a separate step) records them through `recordRun` and `addRunEvent`;
// the page reads them for the workspace the session is active in. A manager (owner or admin) sees every run of the
// workspace; anyone else sees the runs they asked for. Only the person who asked may stop a run.

export const RUN_OUTCOMES = [
  "running",
  "needs-you",
  "succeeded",
  "failed",
] as const
export type RunOutcomeId = (typeof RUN_OUTCOMES)[number]
export type RunFilterId = "all" | "needs-you" | "failed"
const RUN_EVENT_KINDS = [
  "open",
  "click",
  "type",
  "read",
  "download",
  "wait",
  "error",
] as const

export type AgentRunRecord = {
  id: string
  title: string
  channel: string
  outcome: RunOutcomeId
  sites: string[]
  events: RunEventRecord[]
  /** Who asked; null when that account was deleted. */
  askedBy: { id: string; name: string } | null
  sessionId: string | null
  startedAt: Date
  finishedAt: Date | null
}

/** Who reads: a manager reads the whole workspace, anyone else their own runs. */
export type RunReader = {
  organizationId: string
  userId: string
  manager: boolean
}

const clean = (text: unknown, max: number) =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)

/** A site as the list shows it: the host without `www.`; null when it is not an address. */
export function hostOf(address: string): string | null {
  try {
    const url = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `https://${address}`
    )
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes("."))
      return null
    return url.hostname.replace(/^www\./, "").toLowerCase()
  } catch {
    return null
  }
}

function cleanEvent(event: RunEventRecord): RunEventRecord {
  const kind = (RUN_EVENT_KINDS as readonly string[]).includes(event.kind)
    ? event.kind
    : "read"
  const at = new Date(event.at)
  return {
    at: Number.isNaN(at.getTime())
      ? new Date().toISOString()
      : at.toISOString(),
    kind,
    title: clean(event.title, 200),
    ...(event.detail ? { detail: clean(event.detail, 300) } : {}),
    ...(event.state === "waiting" || event.state === "failed"
      ? { state: event.state }
      : {}),
    ...(event.code === "stopped" ? { code: event.code } : {}),
  }
}

const visible = (reader: RunReader): SQL | undefined =>
  reader.manager
    ? eq(agentRun.organizationId, reader.organizationId)
    : and(
        eq(agentRun.organizationId, reader.organizationId),
        eq(agentRun.askedBy, reader.userId)
      )

function toRecord(row: {
  run: typeof agentRun.$inferSelect
  name: string | null
}): AgentRunRecord {
  const { run, name } = row
  return {
    id: run.id,
    title: run.title,
    channel: run.channel,
    outcome: run.outcome,
    sites: run.sites,
    events: run.events,
    askedBy: run.askedBy ? { id: run.askedBy, name: name ?? "" } : null,
    sessionId: run.sessionId,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
  }
}

/** The runs a reader may see, newest first, narrowed by the filter. */
export async function listRuns(
  db: Db,
  reader: RunReader,
  filter: RunFilterId = "all",
  limit = 200
): Promise<AgentRunRecord[]> {
  const rows = await db
    .select({ run: agentRun, name: user.name })
    .from(agentRun)
    .leftJoin(user, eq(user.id, agentRun.askedBy))
    .where(
      and(
        visible(reader),
        filter === "all" ? undefined : eq(agentRun.outcome, filter)
      )
    )
    .orderBy(desc(agentRun.startedAt))
    .limit(limit)
  return rows.map(toRecord)
}

/** One run, when the reader may see it. */
export async function getRun(
  db: Db,
  reader: RunReader,
  id: string
): Promise<AgentRunRecord | null> {
  const [row] = await db
    .select({ run: agentRun, name: user.name })
    .from(agentRun)
    .leftJoin(user, eq(user.id, agentRun.askedBy))
    .where(and(visible(reader), eq(agentRun.id, String(id))))
  return row ? toRecord(row) : null
}

export type RunWeek = {
  runs: number
  /** Succeeded over finished (succeeded or failed), 0 to 1; null when none finished. */
  successRate: number | null
  /** The median length of the finished runs, in milliseconds; null when none finished. */
  medianMs: number | null
  /** Runs waiting on a person now, whenever they started. */
  needsYou: number
}

/** The figures over the list: the last seven days, and what waits now. */
export async function getRunWeek(
  db: Db,
  reader: RunReader,
  now: Date = new Date()
): Promise<RunWeek> {
  const rows = await db
    .select({
      outcome: agentRun.outcome,
      startedAt: agentRun.startedAt,
      finishedAt: agentRun.finishedAt,
    })
    .from(agentRun)
    .where(visible(reader))
  const weekAgo = now.getTime() - 7 * 24 * 3600_000
  const week = rows.filter((row) => row.startedAt.getTime() >= weekAgo)
  const finished = week.filter(
    (row) => row.outcome === "succeeded" || row.outcome === "failed"
  )
  const lengths = finished
    .filter((row) => row.finishedAt)
    .map((row) => row.finishedAt!.getTime() - row.startedAt.getTime())
    .sort((a, b) => a - b)
  const middle = Math.floor(lengths.length / 2)
  return {
    runs: week.length,
    successRate: finished.length
      ? finished.filter((row) => row.outcome === "succeeded").length /
        finished.length
      : null,
    medianMs: lengths.length
      ? lengths.length % 2
        ? lengths[middle]!
        : Math.round((lengths[middle - 1]! + lengths[middle]!) / 2)
      : null,
    needsYou: rows.filter((row) => row.outcome === "needs-you").length,
  }
}

/** Records a run as it starts, for the person who asked; its first event, if any, opens it. */
export async function recordRun(
  db: Db,
  organizationId: string,
  input: {
    title: string
    askedBy: string | null
    channel?: string
    sessionId?: string | null
    events?: RunEventRecord[]
    outcome?: RunOutcomeId
    startedAt?: Date
    finishedAt?: Date | null
  }
): Promise<string> {
  const id = randomUUID()
  const events = (input.events ?? []).map(cleanEvent)
  await db.insert(agentRun).values({
    id,
    organizationId,
    askedBy: input.askedBy,
    channel: clean(input.channel ?? "web", 20) || "web",
    title: clean(input.title, 200),
    outcome: input.outcome ?? "running",
    sites: sitesOf(events),
    events,
    sessionId: input.sessionId ?? null,
    startedAt: input.startedAt ?? new Date(),
    finishedAt: input.finishedAt ?? null,
  })
  return id
}

/** The run of a browser task (D1), newest first: the one the agent's browser adds its events to. */
export async function runOfBrowserSession(
  db: Db,
  organizationId: string,
  sessionId: string
): Promise<{ id: string; outcome: RunOutcomeId } | null> {
  const [row] = await db
    .select({ id: agentRun.id, outcome: agentRun.outcome })
    .from(agentRun)
    .where(
      and(
        eq(agentRun.organizationId, organizationId),
        eq(agentRun.sessionId, sessionId)
      )
    )
    .orderBy(desc(agentRun.startedAt))
    .limit(1)
  return row ?? null
}

/** The hosts of the pages a run opened, once each, in order. */
function sitesOf(events: RunEventRecord[]): string[] {
  const sites: string[] = []
  for (const event of events) {
    if (event.kind !== "open" || !event.detail) continue
    const site = hostOf(event.detail)
    if (site && !sites.includes(site)) sites.push(site)
  }
  return sites
}

/** Adds an event to a running run, and moves its outcome when the event says so. False when the run is not found. */
export async function addRunEvent(
  db: Db,
  organizationId: string,
  id: string,
  event: RunEventRecord,
  outcome?: RunOutcomeId,
  now: Date = new Date()
): Promise<boolean> {
  const [run] = await db
    .select({ events: agentRun.events })
    .from(agentRun)
    .where(
      and(eq(agentRun.organizationId, organizationId), eq(agentRun.id, id))
    )
  if (!run) return false
  const events = [...run.events, cleanEvent(event)]
  const done = outcome === "succeeded" || outcome === "failed"
  await db
    .update(agentRun)
    .set({
      events,
      sites: sitesOf(events),
      ...(outcome ? { outcome } : {}),
      ...(done ? { finishedAt: now } : {}),
    })
    .where(eq(agentRun.id, id))
  return true
}

/**
 * Stops a run that is running or waiting, for the person who asked: it ends as failed, with an event (code `stopped`)
 * that says who stopped it. False when the run is not theirs or has already ended.
 */
export async function stopRun(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  now: Date = new Date()
): Promise<boolean> {
  const [run] = await db
    .select({ events: agentRun.events })
    .from(agentRun)
    .where(
      and(
        eq(agentRun.organizationId, organizationId),
        eq(agentRun.askedBy, userId),
        eq(agentRun.id, String(id)),
        inArray(agentRun.outcome, ["running", "needs-you"])
      )
    )
  if (!run) return false
  await db
    .update(agentRun)
    .set({
      outcome: "failed",
      finishedAt: now,
      events: [
        ...run.events.map(({ state, ...event }) =>
          state === "failed" ? { ...event, state } : event
        ),
        cleanEvent({
          at: now.toISOString(),
          kind: "error",
          title: "",
          state: "failed",
          code: "stopped",
        }),
      ],
    })
    .where(eq(agentRun.id, String(id)))
  return true
}
