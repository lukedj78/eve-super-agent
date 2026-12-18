import "server-only"

import {
  FACTORY_STATIONS,
  getDb,
  getFactoryRun,
  getFactoryWeek,
  listFactoryPullRequests,
  listFactoryRepos,
  listFactoryThreads,
  type FactoryRepoRecord,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type {
  FactoryPullRequest,
  FactoryRepo,
  FactoryWeek,
} from "@/components/screens/work/e15-factory"
import type {
  BoardThread,
  ThreadMessage,
} from "@/components/screens/work/e16-board"
import type {
  FactoryRun,
  StationKey,
} from "@/components/screens/workruns/e5-factory-run"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"
import { getWhen } from "@/lib/when"

// The software factory as its pages show it: the week and the repos (E15), the threads (E16) and one run (E5). Every
// member of the workspace reads them; onboarding a repo is for its admins (see actions.ts).

const DAY = 24 * 3600_000

async function tenant() {
  const caller = await getSessionTenant()
  if (!caller) throw new Error("Not signed in")
  return caller
}

type Trend = FactoryWeek["threads"]

export type FactoryPage = {
  week: FactoryWeek
  pullRequests: FactoryPullRequest[]
  counts: { open: number; merged: number; closed: number }
  repos: FactoryRepo[]
  /** The repo Eve is setting up and has not opened its pull request for yet. */
  onboarding?: string
  canOnboard: boolean
}

export async function getFactoryPage(): Promise<FactoryPage> {
  const caller = await tenant()
  const db = getDb()
  const now = new Date()
  const [week, prs, repos, format, t] = await Promise.all([
    getFactoryWeek(db, caller.organizationId, now),
    listFactoryPullRequests(db, caller.organizationId),
    listFactoryRepos(db, caller.organizationId),
    getFormatter(),
    getTranslations("Screens.E15"),
  ])
  const number = (value: number) => format.number(value)
  const day = (date: Date) =>
    format.dateTime(date, { month: "short", day: "numeric" })

  // A count against last week: +14%, −9%, or 0% when it held; no delta when last week had none to compare with.
  const count = (pair: [number, number]): Trend => {
    const [now_, last] = pair
    if (!last) return { value: number(now_), delta: "", trend: "flat" }
    const change = Math.round(((now_ - last) / last) * 100)
    return {
      value: number(now_),
      delta: `${change > 0 ? "+" : change < 0 ? "−" : ""}${Math.abs(change)}%`,
      trend: change > 0 ? "up" : change < 0 ? "down" : "flat",
    }
  }
  const answered = (pair: [number | null, number | null]): Trend => {
    const [now_, last] = pair
    if (now_ === null) return { value: "–", delta: "", trend: "flat" }
    const value = format.number(now_, {
      style: "percent",
      maximumFractionDigits: 0,
    })
    if (last === null) return { value, delta: "", trend: "flat" }
    const points = Math.round(now_ * 100) - Math.round(last * 100)
    return {
      value,
      delta: t("points", {
        sign: points > 0 ? "+" : points < 0 ? "−" : "",
        count: Math.abs(points),
      }),
      trend: points > 0 ? "up" : points < 0 ? "down" : "flat",
    }
  }
  const minutes = (ms: number) => Math.max(1, Math.round(ms / 60_000))
  const firstReply = (pair: [number | null, number | null]): Trend => {
    const [now_, last] = pair
    if (now_ === null) return { value: "–", delta: "", trend: "flat" }
    const value = t("minutes", { count: minutes(now_) })
    if (last === null) return { value, delta: "", trend: "flat" }
    const change = minutes(now_) - minutes(last)
    return {
      value,
      delta: t("minutesDelta", {
        sign: change > 0 ? "+" : change < 0 ? "−" : "",
        count: Math.abs(change),
      }),
      trend: change > 0 ? "up" : change < 0 ? "down" : "flat",
    }
  }

  const thisWeek = prs.filter(
    (pr) => pr.updatedAt.getTime() >= now.getTime() - 7 * DAY
  )
  const detail = (repo: FactoryRepoRecord) =>
    repo.state === "active"
      ? t("repoDetail.active", {
          day: day(repo.changedAt),
          count: repo.openPullRequests,
        })
      : repo.state === "failed"
        ? t("repoDetail.failed", { day: day(repo.changedAt) })
        : repo.setupPullRequest
          ? t("repoDetail.onboarding")
          : t("repoDetail.opening")

  return {
    week: {
      range: t("range", {
        from: day(new Date(now.getTime() - 6 * DAY)),
        to: day(now),
      }),
      threads: count(week.threads),
      messages: count(week.messages),
      answered: answered(week.answered),
      firstReply: firstReply(week.firstReplyMs),
    },
    pullRequests: thisWeek.slice(0, 6).map((pr) => ({
      id: pr.id,
      number: pr.number,
      title: pr.title,
      repo: pr.repo,
      updated: day(pr.updatedAt),
      state: pr.state,
    })),
    counts: {
      open: thisWeek.filter((pr) => pr.state === "open" || pr.state === "draft")
        .length,
      merged: thisWeek.filter((pr) => pr.state === "merged").length,
      closed: thisWeek.filter((pr) => pr.state === "closed").length,
    },
    repos: repos.map((repo) => ({
      id: repo.id,
      name: repo.name,
      detail: detail(repo),
      state: repo.state,
    })),
    onboarding: repos.findLast(
      (repo) => repo.state === "onboarding" && !repo.setupPullRequest
    )?.name,
    canOnboard: isManager(caller),
  }
}

export type BoardPage = {
  threads: BoardThread[]
  /** Every thread's messages, by its id: the page shows the one picked. */
  messages: Record<string, ThreadMessage[]>
}

export async function getBoardPage(): Promise<BoardPage> {
  const caller = await tenant()
  const [threads, when, format] = await Promise.all([
    listFactoryThreads(getDb(), caller.organizationId),
    getWhen(),
    getFormatter(),
  ])
  const today = format.dateTime(new Date(), { dateStyle: "short" })
  // Today a time, before that the day: as the list of threads reads best.
  const short = (date: Date) =>
    format.dateTime(date, { dateStyle: "short" }) === today
      ? format.dateTime(date, {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        })
      : when(date, { day: true })
  return {
    threads: threads.map((thread) => ({
      id: thread.id,
      source: thread.source,
      title: thread.title,
      place: thread.place,
      updated: short(thread.updatedAt),
      state: thread.state,
      decision: thread.decision,
    })),
    messages: Object.fromEntries(
      threads.map((thread) => [
        thread.id,
        thread.messages.map((message, index) => ({
          id: `${thread.id}-${index}`,
          author: message.author,
          agent: message.agent,
          at: short(new Date(message.at)),
          text: message.text,
        })),
      ])
    ),
  }
}

export type FactoryRunPage = {
  run: FactoryRun
  /** Where its pull request is on GitHub. */
  pullRequestUrl?: string
}

/** One run of the workspace; null for an unknown id. */
export async function getFactoryRunPage(
  id: string
): Promise<FactoryRunPage | null> {
  const caller = await tenant()
  const [record, format] = await Promise.all([
    getFactoryRun(getDb(), caller.organizationId, id),
    getFormatter(),
  ])
  if (!record) return null
  const stations = FACTORY_STATIONS.map(
    (key) =>
      record.stations.find((station) => station.key === key) ?? {
        key,
        state: "waiting" as const,
      }
  )
  // The station at work, or the one that stopped; once all are done, the last.
  const current: StationKey =
    stations.find((station) =>
      ["running", "asking", "failed"].includes(station.state)
    )?.key ??
    (stations.every((s) => s.state === "done") ? "reviewer" : "classifier")
  return {
    run: {
      number: record.number,
      title: record.title,
      source: record.source,
      started: format.relativeTime(record.startedAt, new Date()),
      status: record.status,
      stations,
      current: {
        station: current,
        steps: record.steps.map((step) => ({
          title: step.title,
          detail: step.detail,
          status: step.status,
        })),
      },
      pullRequest: record.pullRequest ?? undefined,
      clarification:
        record.question && record.questionStation
          ? {
              station: record.questionStation,
              question: record.question,
              answer: record.answer ?? undefined,
              answeredBy: record.answer
                ? (record.answeredByName ?? undefined)
                : undefined,
            }
          : undefined,
      failure: record.failure ?? undefined,
    },
    pullRequestUrl: record.pullRequest
      ? `https://github.com/${record.pullRequest.repo}/pull/${record.pullRequest.number}`
      : undefined,
  }
}
