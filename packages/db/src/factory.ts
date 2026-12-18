import { randomUUID } from "node:crypto"

import { and, asc, desc, eq, gte, inArray, lt } from "drizzle-orm"

import type { Db } from "./client.ts"
import {
  factoryPullRequest,
  factoryRepo,
  factoryRun,
  factoryThread,
  type FactoryMessageRecord,
  type FactoryStationRecord,
  type FactoryStepRecord,
} from "./schema/factory.ts"
import { user } from "./schema/auth.ts"

// The software factory (E15, E16, E5). Every function takes the tenant that route auth verified and narrows every query
// to it. The agent's factory (a separate step) records threads, pull requests, runs and repositories' setup with the
// `record*` functions; the pages onboard a repository, reply in a thread, stop a run and answer a station.

export const FACTORY_STATIONS = [
  "classifier",
  "researcher",
  "analyst",
  "implementer",
  "reviewer",
] as const

export const FACTORY_REPLY_MAX = 4000

export class FactoryInputError extends Error {
  readonly code: "repo" | "duplicate" | "reply" | "answer"
  constructor(code: FactoryInputError["code"]) {
    super(`Invalid factory ${code}`)
    this.name = "FactoryInputError"
    this.code = code
  }
}

const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/

/** A repository as GitHub names it (owner/name), from a name or its address; null when it is neither. */
export function repoName(raw: string): string | null {
  const text = String(raw ?? "")
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "")
  return REPO.test(text) ? text : null
}

export type FactoryRepoRecord = typeof factoryRepo.$inferSelect & {
  openPullRequests: number
}

export async function listFactoryRepos(
  db: Db,
  organizationId: string
): Promise<FactoryRepoRecord[]> {
  const [repos, open] = await Promise.all([
    db
      .select()
      .from(factoryRepo)
      .where(eq(factoryRepo.organizationId, organizationId))
      .orderBy(asc(factoryRepo.createdAt)),
    db
      .select({ repo: factoryPullRequest.repo })
      .from(factoryPullRequest)
      .where(
        and(
          eq(factoryPullRequest.organizationId, organizationId),
          inArray(factoryPullRequest.state, ["draft", "open"])
        )
      ),
  ])
  return repos.map((repo) => ({
    ...repo,
    openPullRequests: open.filter((pr) => pr.repo === repo.name).length,
  }))
}

/** Asks Eve to onboard a repository: it shows as onboarding until Eve's setup pull request is merged. */
export async function onboardRepo(
  db: Db,
  organizationId: string,
  raw: string,
  now: Date = new Date()
): Promise<string> {
  const name = repoName(raw)
  if (!name) throw new FactoryInputError("repo")
  const id = randomUUID()
  const added = await db
    .insert(factoryRepo)
    .values({ id, organizationId, name, createdAt: now, changedAt: now })
    .onConflictDoNothing()
    .returning({ id: factoryRepo.id })
  if (!added.length) throw new FactoryInputError("duplicate")
  return name
}

/** The agent moves a repository's setup on: its pull request opened, merged (active) or failed. */
export async function recordRepoSetup(
  db: Db,
  organizationId: string,
  name: string,
  change: {
    state: "active" | "onboarding" | "failed"
    setupPullRequest?: number
  },
  now: Date = new Date()
): Promise<boolean> {
  const updated = await db
    .update(factoryRepo)
    .set({
      state: change.state,
      changedAt: now,
      ...(change.setupPullRequest
        ? { setupPullRequest: change.setupPullRequest }
        : {}),
    })
    .where(
      and(
        eq(factoryRepo.organizationId, organizationId),
        eq(factoryRepo.name, name)
      )
    )
    .returning({ id: factoryRepo.id })
  return updated.length > 0
}

export type FactoryPullRequestRecord = typeof factoryPullRequest.$inferSelect

export async function listFactoryPullRequests(
  db: Db,
  organizationId: string
): Promise<FactoryPullRequestRecord[]> {
  return db
    .select()
    .from(factoryPullRequest)
    .where(eq(factoryPullRequest.organizationId, organizationId))
    .orderBy(desc(factoryPullRequest.updatedAt))
}

export async function recordFactoryPullRequest(
  db: Db,
  organizationId: string,
  pr: {
    repo: string
    number: number
    title: string
    state: FactoryPullRequestRecord["state"]
  },
  now: Date = new Date()
): Promise<void> {
  await db
    .insert(factoryPullRequest)
    .values({ id: randomUUID(), organizationId, ...pr, updatedAt: now })
    .onConflictDoUpdate({
      target: [
        factoryPullRequest.organizationId,
        factoryPullRequest.repo,
        factoryPullRequest.number,
      ],
      set: { title: pr.title, state: pr.state, updatedAt: now },
    })
}

export type FactoryThreadRecord = typeof factoryThread.$inferSelect

export async function listFactoryThreads(
  db: Db,
  organizationId: string
): Promise<FactoryThreadRecord[]> {
  return db
    .select()
    .from(factoryThread)
    .where(eq(factoryThread.organizationId, organizationId))
    .orderBy(desc(factoryThread.updatedAt))
    .limit(200)
}

export async function recordFactoryThread(
  db: Db,
  organizationId: string,
  input: {
    source: "github" | "slack"
    title: string
    place: string
    state: FactoryThreadRecord["state"]
    decision: string
    messages: FactoryMessageRecord[]
    createdAt?: Date
  },
  now: Date = new Date()
): Promise<string> {
  const id = randomUUID()
  const firstReply = input.messages.find((message) => message.agent)
  await db.insert(factoryThread).values({
    id,
    organizationId,
    source: input.source,
    title: input.title.slice(0, 300),
    place: input.place.slice(0, 120),
    state: input.state,
    decision: input.decision.slice(0, 300),
    messages: input.messages,
    firstReplyAt: firstReply ? new Date(firstReply.at) : null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  })
  return id
}

/**
 * A person's reply in a thread, written here: it joins the thread, which counts as answered. The agent sends it on to
 * GitHub or Slack (a separate step). False when the thread is not found.
 */
export async function replyInFactoryThread(
  db: Db,
  organizationId: string,
  author: { userId: string; name: string },
  id: string,
  text: string,
  now: Date = new Date()
): Promise<boolean> {
  const clean = String(text ?? "").trim()
  if (!clean || clean.length > FACTORY_REPLY_MAX)
    throw new FactoryInputError("reply")
  const [thread] = await db
    .select({ messages: factoryThread.messages })
    .from(factoryThread)
    .where(
      and(
        eq(factoryThread.organizationId, organizationId),
        eq(factoryThread.id, String(id))
      )
    )
  if (!thread) return false
  await db
    .update(factoryThread)
    .set({
      messages: [
        ...thread.messages,
        {
          author: author.name,
          userId: author.userId,
          at: now.toISOString(),
          text: clean,
        },
      ],
      state: "answered",
      updatedAt: now,
    })
    .where(eq(factoryThread.id, String(id)))
  return true
}

export type FactoryWeekRecord = {
  threads: [number, number]
  messages: [number, number]
  /** Answered over all, 0 to 1, this week and the last; null without threads. */
  answered: [number | null, number | null]
  /** The median time to Eve's first reply, in milliseconds; null without one. */
  firstReplyMs: [number | null, number | null]
}

const median = (values: number[]) => {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2
}

/** This week's figures (the last seven days) beside the seven before. */
export async function getFactoryWeek(
  db: Db,
  organizationId: string,
  now: Date = new Date()
): Promise<FactoryWeekRecord> {
  const day = 24 * 3600_000
  const rows = await db
    .select({
      createdAt: factoryThread.createdAt,
      firstReplyAt: factoryThread.firstReplyAt,
      messages: factoryThread.messages,
      state: factoryThread.state,
    })
    .from(factoryThread)
    .where(
      and(
        eq(factoryThread.organizationId, organizationId),
        gte(factoryThread.createdAt, new Date(now.getTime() - 14 * day)),
        lt(factoryThread.createdAt, now)
      )
    )
  const weekAgo = now.getTime() - 7 * day
  const split = [
    rows.filter((row) => row.createdAt.getTime() >= weekAgo),
    rows.filter((row) => row.createdAt.getTime() < weekAgo),
  ] as const
  const figures = split.map((week) => {
    const counted = week.filter((row) => row.state !== "silent")
    return {
      threads: week.length,
      messages: week.reduce((sum, row) => sum + row.messages.length, 0),
      answered: counted.length
        ? counted.filter(
            (row) =>
              row.firstReplyAt ||
              row.state === "answered" ||
              row.state === "closed"
          )
            .length / counted.length
        : null,
      firstReplyMs: median(
        week
          .filter((row) => row.firstReplyAt)
          .map((row) => row.firstReplyAt!.getTime() - row.createdAt.getTime())
      ),
    }
  })
  const [now_, last] = figures as [
    (typeof figures)[number],
    (typeof figures)[number],
  ]
  return {
    threads: [now_.threads, last.threads],
    messages: [now_.messages, last.messages],
    answered: [now_.answered, last.answered],
    firstReplyMs: [now_.firstReplyMs, last.firstReplyMs],
  }
}

export type FactoryRunRecord = typeof factoryRun.$inferSelect

export async function getFactoryRun(
  db: Db,
  organizationId: string,
  id: string
): Promise<(FactoryRunRecord & { answeredByName: string | null }) | null> {
  const [row] = await db
    .select({ run: factoryRun, answeredByName: user.name })
    .from(factoryRun)
    .leftJoin(user, eq(user.id, factoryRun.answeredBy))
    .where(
      and(
        eq(factoryRun.organizationId, organizationId),
        eq(factoryRun.id, String(id))
      )
    )
  return row ? { ...row.run, answeredByName: row.answeredByName } : null
}

export async function listFactoryRuns(
  db: Db,
  organizationId: string,
  limit = 20
): Promise<FactoryRunRecord[]> {
  return db
    .select()
    .from(factoryRun)
    .where(eq(factoryRun.organizationId, organizationId))
    .orderBy(desc(factoryRun.startedAt))
    .limit(limit)
}

export async function recordFactoryRun(
  db: Db,
  organizationId: string,
  input: {
    number: number
    title: string
    source: string
    status: FactoryRunRecord["status"]
    stations: FactoryStationRecord[]
    steps?: FactoryStepRecord[]
    pullRequest?: FactoryRunRecord["pullRequest"]
    question?: { station: FactoryStationRecord["key"]; text: string } | null
    failure?: string | null
    startedAt?: Date
  }
): Promise<string> {
  const id = randomUUID()
  await db.insert(factoryRun).values({
    id,
    organizationId,
    number: input.number,
    title: input.title.slice(0, 300),
    source: input.source.slice(0, 40),
    status: input.status,
    stations: input.stations,
    steps: input.steps ?? [],
    pullRequest: input.pullRequest ?? null,
    questionStation: input.question?.station ?? null,
    question: input.question?.text.slice(0, 1000) ?? null,
    failure: input.failure ?? null,
    startedAt: input.startedAt ?? new Date(),
  })
  return id
}

/** Stops a run that is running or paused: it ends as failed, the station at work marked so. */
export async function stopFactoryRun(
  db: Db,
  organizationId: string,
  id: string
): Promise<boolean> {
  const run = await getFactoryRun(db, organizationId, id)
  if (!run || (run.status !== "running" && run.status !== "paused"))
    return false
  await db
    .update(factoryRun)
    .set({
      status: "failed",
      failure: null,
      stations: run.stations.map((station) =>
        station.state === "running" || station.state === "asking"
          ? { ...station, state: "failed" as const }
          : station
      ),
    })
    .where(eq(factoryRun.id, run.id))
  return true
}

/**
 * Answers the question a station asked: the run takes up again at that station. False when the run is not found or
 * asks nothing now.
 */
export async function answerFactoryRun(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  answer: string
): Promise<boolean> {
  const clean = String(answer ?? "").trim()
  if (!clean || clean.length > FACTORY_REPLY_MAX)
    throw new FactoryInputError("answer")
  const run = await getFactoryRun(db, organizationId, id)
  if (!run || run.status !== "paused" || !run.question || run.answer)
    return false
  await db
    .update(factoryRun)
    .set({
      answer: clean,
      answeredBy: userId,
      status: "running",
      stations: run.stations.map((station) =>
        station.state === "asking"
          ? { ...station, state: "running" as const }
          : station
      ),
    })
    .where(eq(factoryRun.id, run.id))
  return true
}

/** Restarts the station that failed: the run is running again from it. */
export async function restartFactoryStation(
  db: Db,
  organizationId: string,
  id: string
): Promise<boolean> {
  const run = await getFactoryRun(db, organizationId, id)
  if (!run || run.status !== "failed") return false
  await db
    .update(factoryRun)
    .set({
      status: "running",
      failure: null,
      steps: [],
      stations: run.stations.map((station) =>
        station.state === "failed"
          ? { key: station.key, state: "running" as const }
          : station
      ),
    })
    .where(eq(factoryRun.id, run.id))
  return true
}
