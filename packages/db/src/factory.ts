import { randomUUID } from "node:crypto"

import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  sql,
} from "drizzle-orm"

import type { Db } from "./client.ts"
import {
  factoryPullRequest,
  factoryRepo,
  factoryRun,
  factoryThread,
  type FactoryMessageRecord,
  type FactoryThreadTarget,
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
  now: Date = new Date(),
  addedBy: string | null = null
): Promise<string> {
  const name = repoName(raw)
  if (!name) throw new FactoryInputError("repo")
  const id = randomUUID()
  const added = await db
    .insert(factoryRepo)
    .values({ id, organizationId, name, addedBy, createdAt: now, changedAt: now })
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

/** The repositories waiting for Eve to set them up, whose setup nobody took up yet (the agent's sweep). */
export async function pendingRepoSetups(db: Db): Promise<FactoryRepoRecord[]> {
  const rows = await db
    .select()
    .from(factoryRepo)
    .where(
      and(
        eq(factoryRepo.state, "onboarding"),
        isNull(factoryRepo.setupPullRequest),
        isNull(factoryRepo.setupStartedAt)
      )
    )
    .orderBy(asc(factoryRepo.createdAt))
    .limit(20)
  return rows.map((row) => ({ ...row, openPullRequests: 0 }))
}

/** Takes up a repository's setup once: true for the one call that took it. */
export async function takeUpRepoSetup(
  db: Db,
  id: string,
  now: Date = new Date()
): Promise<boolean> {
  const taken = await db
    .update(factoryRepo)
    .set({ setupStartedAt: now })
    .where(and(eq(factoryRepo.id, String(id)), isNull(factoryRepo.setupStartedAt)))
    .returning({ id: factoryRepo.id })
  return taken.length > 0
}

/** A repository of the workspace by its name, or null. */
export async function getFactoryRepo(
  db: Db,
  organizationId: string,
  name: string
): Promise<typeof factoryRepo.$inferSelect | null> {
  const [row] = await db
    .select()
    .from(factoryRepo)
    .where(
      and(
        eq(factoryRepo.organizationId, organizationId),
        sql`lower(${factoryRepo.name}) = ${name.toLowerCase()}`
      )
    )
  return row ?? null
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

/** A pull request the factory counts was merged or closed on GitHub; one it does not count stays out. */
export async function closeFactoryPullRequest(
  db: Db,
  organizationId: string,
  pr: { repo: string; number: number; merged: boolean },
  now: Date = new Date()
): Promise<boolean> {
  const updated = await db
    .update(factoryPullRequest)
    .set({ state: pr.merged ? "merged" : "closed", updatedAt: now })
    .where(
      and(
        eq(factoryPullRequest.organizationId, organizationId),
        eq(factoryPullRequest.repo, pr.repo),
        eq(factoryPullRequest.number, pr.number)
      )
    )
    .returning({ id: factoryPullRequest.id })
  return updated.length > 0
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
          sent: false,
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

/**
 * A message in a conversation of GitHub or Slack that Eve takes part in (E16), from the channel as it happens: the
 * conversation is found by the channel's own reference, or starts. Someone's message leaves it waiting for an answer;
 * Eve's answers it, and the first one is when Eve first answered.
 */
export async function noteFactoryMessage(
  db: Db,
  organizationId: string,
  input: {
    source: "github" | "slack"
    ref: string
    title: string
    place: string
    target: FactoryThreadTarget
    message: FactoryMessageRecord
  },
  now: Date = new Date()
): Promise<string> {
  const message = {
    ...input.message,
    text: input.message.text.slice(0, FACTORY_REPLY_MAX),
  }
  const state = message.agent ? ("answered" as const) : ("needs-reply" as const)
  const decision = message.agent ? "Eve answered" : "Waiting for an answer"
  const [row] = await db
    .insert(factoryThread)
    .values({
      id: randomUUID(),
      organizationId,
      source: input.source,
      ref: input.ref.slice(0, 300),
      title: input.title.slice(0, 300) || input.place,
      place: input.place.slice(0, 120),
      target: input.target,
      state,
      decision,
      messages: [message],
      firstReplyAt: message.agent ? now : null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [factoryThread.organizationId, factoryThread.ref],
      set: {
        messages: sql`(${factoryThread.messages} || ${JSON.stringify([message])}::jsonb)`,
        state,
        decision,
        firstReplyAt: message.agent
          ? sql`coalesce(${factoryThread.firstReplyAt}, ${now})`
          : sql`${factoryThread.firstReplyAt}`,
        updatedAt: now,
      },
    })
    .returning({ id: factoryThread.id })
  return row!.id
}

/** The conversations with a reply written on the board that the agent has not sent on yet. */
export async function unsentFactoryReplies(db: Db): Promise<string[]> {
  const rows = await db
    .select({ id: factoryThread.id })
    .from(factoryThread)
    .where(sql`${factoryThread.messages} @> '[{"sent": false}]'::jsonb`)
    .limit(50)
  return rows.map((row) => row.id)
}

/** A conversation by its id alone, for the agent sending on what was written on the board. */
export async function findFactoryThread(
  db: Db,
  id: string
): Promise<FactoryThreadRecord | null> {
  const [row] = await db
    .select()
    .from(factoryThread)
    .where(eq(factoryThread.id, String(id)))
  return row ?? null
}

/** Marks a reply written on the board as sent on, by when it was written and who wrote it. */
export async function markFactoryReplySent(
  db: Db,
  id: string,
  reply: { at: string; userId: string }
): Promise<void> {
  const thread = await findFactoryThread(db, id)
  if (!thread) return
  await db
    .update(factoryThread)
    .set({
      messages: thread.messages.map((message) =>
        message.sent === false &&
        message.at === reply.at &&
        message.userId === reply.userId
          ? { ...message, sent: true }
          : message
      ),
    })
    .where(eq(factoryThread.id, thread.id))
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
      resumeRequestedAt: new Date(),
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
      resumeRequestedAt: new Date(),
      stations: run.stations.map((station) =>
        station.state === "failed"
          ? { key: station.key, state: "running" as const }
          : station
      ),
    })
    .where(eq(factoryRun.id, run.id))
  return true
}

/**
 * The agent starts a run for a ticket handed to Eve (E5): the classifier at work, the other stations waiting. Null when
 * the ticket already has a run, so the same ticket never runs twice.
 */
export async function startFactoryRun(
  db: Db,
  organizationId: string,
  input: {
    repo: string
    number: number
    title: string
    source: string
    startedBy: string
  },
  now: Date = new Date()
): Promise<string | null> {
  const id = randomUUID()
  const added = await db
    .insert(factoryRun)
    .values({
      id,
      organizationId,
      repo: input.repo,
      number: input.number,
      title: input.title.slice(0, 300),
      source: input.source.slice(0, 40),
      status: "running",
      stations: FACTORY_STATIONS.map((key, index) => ({
        key,
        state: index === 0 ? ("running" as const) : ("waiting" as const),
      })),
      startedBy: input.startedBy,
      startedAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: factoryRun.id })
  return added[0]?.id ?? null
}

/** A run by its id, in any workspace: for the agent, which reads the workspace from it. */
export async function findFactoryRun(
  db: Db,
  id: string
): Promise<FactoryRunRecord | null> {
  const [row] = await db
    .select()
    .from(factoryRun)
    .where(eq(factoryRun.id, String(id)))
  return row ?? null
}

/**
 * The agent moves the station at work: its steps so far, or its end. `done` hands the run to the next station (the
 * reviewer's ends the run), `asking` pauses it on a question for a person, `failed` stops it. Only a running run moves,
 * and only at the station that works now: null otherwise (a person stopped it, or it waits for an answer).
 */
export async function moveFactoryStation(
  db: Db,
  organizationId: string,
  id: string,
  change: {
    station: FactoryStationRecord["key"]
    state?: "done" | "asking" | "failed"
    result?: string
    question?: string
    failure?: string
    steps?: FactoryStepRecord[]
    pullRequest?: FactoryRunRecord["pullRequest"]
  }
): Promise<FactoryRunRecord | null> {
  const run = await getFactoryRun(db, organizationId, id)
  if (!run || run.status !== "running") return null
  const at = run.stations.findIndex((station) => station.state === "running")
  if (at < 0 || run.stations[at]!.key !== change.station) return null
  const stations = run.stations.map((station) => ({ ...station }))
  const set: Partial<typeof factoryRun.$inferInsert> = {}
  if (change.steps) set.steps = change.steps.slice(0, 40)
  if (change.pullRequest) set.pullRequest = change.pullRequest
  if (change.state === "done") {
    stations[at] = {
      key: change.station,
      state: "done",
      ...(change.result ? { result: change.result.slice(0, 300) } : {}),
    }
    const next = stations[at + 1]
    if (next) stations[at + 1] = { key: next.key, state: "running" }
    else set.status = "done"
    set.steps = []
  } else if (change.state === "asking") {
    const question = String(change.question ?? "").trim()
    if (!question) return null
    stations[at] = { key: change.station, state: "asking" }
    set.status = "paused"
    set.questionStation = change.station
    set.question = question.slice(0, 1000)
    set.answer = null
    set.answeredBy = null
  } else if (change.state === "failed") {
    stations[at] = { key: change.station, state: "failed" }
    set.status = "failed"
    set.failure = String(change.failure ?? "").slice(0, 300) || null
  }
  const [row] = await db
    .update(factoryRun)
    .set({ ...set, stations })
    .where(and(eq(factoryRun.id, run.id), eq(factoryRun.status, "running")))
    .returning()
  return row ?? null
}

/** The runs a person answered or restarted on their page that the agent has not taken up again (the agent's sweep). */
export async function pendingFactoryResumes(db: Db): Promise<string[]> {
  const rows = await db
    .select({ id: factoryRun.id })
    .from(factoryRun)
    .where(
      and(
        eq(factoryRun.status, "running"),
        isNotNull(factoryRun.resumeRequestedAt)
      )
    )
    .orderBy(asc(factoryRun.resumeRequestedAt))
    .limit(20)
  return rows.map((row) => row.id)
}

/** Takes up a run's resume once: the run as it stands for the one call that took it, null for any other. */
export async function takeUpFactoryResume(
  db: Db,
  id: string
): Promise<(FactoryRunRecord & { resumedAt: Date }) | null> {
  const run = await findFactoryRun(db, id)
  if (!run?.resumeRequestedAt || run.status !== "running") return null
  const [row] = await db
    .update(factoryRun)
    .set({ resumeRequestedAt: null })
    .where(
      and(
        eq(factoryRun.id, run.id),
        eq(factoryRun.resumeRequestedAt, run.resumeRequestedAt)
      )
    )
    .returning()
  return row ? { ...row, resumedAt: run.resumeRequestedAt } : null
}
