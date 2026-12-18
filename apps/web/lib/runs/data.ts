import "server-only"

import {
  getDb,
  getRun,
  getRunWeek,
  isChatChannel,
  listRuns,
  type AgentRunRecord,
  type RunReader,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type {
  AgentRun,
  RunEvent,
  RunFilter,
  RunStats,
} from "@/components/screens/work/e13-runs"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"
import { getWhen } from "@/lib/when"

// Eve's browser runs (E13) as the pages show them. A manager reads every run of the workspace, anyone else the runs
// they asked for; only the person who asked may stop a run or sign in for it.

async function reader(): Promise<RunReader> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  return {
    organizationId: tenant.organizationId,
    userId: tenant.userId,
    manager: isManager(tenant),
  }
}

/** A length of time as the list shows it: 48 s, 3 m 05 s, 1 h 12 m. */
export function lengthOf(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000))
  if (seconds < 60) return `${seconds} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60)
    return `${minutes} m ${String(seconds % 60).padStart(2, "0")} s`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} m`
}

async function shape() {
  const [format, channels, t, started] = await Promise.all([
    getFormatter(),
    getTranslations("Screens.B17.channel"),
    getTranslations("Screens.E13"),
    getWhen(),
  ])
  const run = (record: AgentRunRecord): AgentRun => ({
    id: record.id,
    title: record.title,
    startedAt: started(record.startedAt),
    // Finished: until it ended; waiting on someone: until it stopped to wait; still running: not yet known.
    duration:
      record.finishedAt || record.outcome === "needs-you"
        ? lengthOf(
            (
              record.finishedAt ??
              new Date(record.events.at(-1)?.at ?? record.startedAt)
            ).getTime() - record.startedAt.getTime()
          )
        : "—",
    outcome: record.outcome,
    sites: record.sites,
    askedBy: record.askedBy?.name || t("someone"),
    channel: isChatChannel(record.channel)
      ? channels(record.channel)
      : record.channel,
  })
  return { run, format, t }
}

export type RunsPage = {
  runs: AgentRun[]
  stats: RunStats
}

export async function getRunsPage(filter: RunFilter): Promise<RunsPage> {
  const who = await reader()
  const db = getDb()
  const [records, week, { run, format }] = await Promise.all([
    listRuns(db, who, filter),
    getRunWeek(db, who),
    shape(),
  ])
  return {
    runs: records.map(run),
    stats: {
      runs: week.runs,
      successRate:
        week.successRate === null
          ? "–"
          : format.number(week.successRate, {
              style: "percent",
              maximumFractionDigits: 0,
            }),
      medianDuration: week.medianMs === null ? "–" : lengthOf(week.medianMs),
      needsYou: week.needsYou,
    },
  }
}

export type RunPage = {
  run: AgentRun
  events: RunEvent[]
  /** The reader asked for it: they may stop it. */
  canStop: boolean
  /** The reader asked for it and it runs in a browser session of theirs: they may sign in where it waits. */
  canSignIn: boolean
}

/** One run, for someone who may see it; null for anyone else or an unknown id. */
export async function getRunPage(id: string): Promise<RunPage | null> {
  const who = await reader()
  const [record, { run, format, t }] = await Promise.all([
    getRun(getDb(), who, id),
    shape(),
  ])
  if (!record) return null
  return {
    run: run(record),
    canStop: record.askedBy?.id === who.userId,
    canSignIn: record.askedBy?.id === who.userId && Boolean(record.sessionId),
    events: record.events.map((event, index) => ({
      id: `e${index}`,
      at: format.dateTime(new Date(event.at), {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }),
      kind: event.kind,
      title: event.code === "stopped" ? t("stoppedEvent") : event.title,
      detail: event.detail,
      state: event.state,
    })),
  }
}
