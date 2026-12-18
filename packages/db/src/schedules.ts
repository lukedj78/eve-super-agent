import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member } from "./schema/auth.ts"
import { schedule, scheduleRun } from "./schema/schedules.ts"

// Scheduled tasks (F5), for the schedules page and, later, the runner that does them. Every function takes the tenant
// that route auth verified and the person: a schedule and its runs are found only in their workspace, and only by the
// person who made it. The next run is worked out here, in the zone the schedule was saved in, so the page and the
// runner agree on it.

export const SCHEDULE_TASK_MAX_LENGTH = 500
export const SCHEDULE_ANSWER_MAX_LENGTH = 500

export const SCHEDULE_REPEATS = [
  "daily",
  "weekdays",
  "weekly",
  "monthly",
] as const
export const SCHEDULE_DAYS = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const
export const SCHEDULE_DELIVERIES = ["chat", "email", "channel"] as const

export type ScheduleRepeat = (typeof SCHEDULE_REPEATS)[number]
export type ScheduleDay = (typeof SCHEDULE_DAYS)[number]
export type ScheduleDeliver = (typeof SCHEDULE_DELIVERIES)[number]
export type ScheduleRunStatus = "done" | "failed" | "waiting"

export type ScheduleInput = {
  task: string
  repeat: ScheduleRepeat
  /** The weekday of a weekly schedule; ignored for the others. */
  day?: string | null
  /** `HH:MM`, 24-hour. */
  time: string
  timeZone: string
  deliver: ScheduleDeliver
  askFirst: boolean
  active?: boolean
}

export type ScheduleRecord = {
  id: string
  task: string
  repeat: ScheduleRepeat
  day: ScheduleDay | null
  time: string
  timeZone: string
  deliver: ScheduleDeliver
  askFirst: boolean
  active: boolean
  /** When it runs next; null while it is paused. */
  next: Date | null
  /** The latest run; `answered` once the person answered a run that stopped to ask. */
  last: { status: ScheduleRunStatus; at: Date; answered: boolean } | null
}

export type ScheduleRunRecord = {
  id: string
  scheduleId: string
  task: string
  status: ScheduleRunStatus
  startedAt: Date
  finishedAt: Date
  sentTo: string | null
  output: string[]
  question: { text: string; options: string[] } | null
  answer: string | null
}

/** A write the schedules refuse, named so the caller can say why in its own words. */
export class ScheduleInputError extends Error {
  readonly code:
    "task" | "repeat" | "day" | "time" | "zone" | "deliver" | "answer"
  constructor(code: ScheduleInputError["code"]) {
    super(`Invalid schedule ${code}`)
    this.name = "ScheduleInputError"
    this.code = code
  }
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/

function validZone(zone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone })
    return true
  } catch {
    return false
  }
}

function clean(input: ScheduleInput) {
  const task = input.task.trim()
  if (!task || task.length > SCHEDULE_TASK_MAX_LENGTH)
    throw new ScheduleInputError("task")
  if (!SCHEDULE_REPEATS.includes(input.repeat))
    throw new ScheduleInputError("repeat")
  let day: ScheduleDay | null = null
  if (input.repeat === "weekly") {
    if (!SCHEDULE_DAYS.includes(input.day as ScheduleDay))
      throw new ScheduleInputError("day")
    day = input.day as ScheduleDay
  }
  if (!TIME.test(input.time)) throw new ScheduleInputError("time")
  if (!validZone(input.timeZone)) throw new ScheduleInputError("zone")
  if (!SCHEDULE_DELIVERIES.includes(input.deliver))
    throw new ScheduleInputError("deliver")
  return {
    task,
    repeat: input.repeat,
    day,
    time: input.time,
    timeZone: input.timeZone,
    deliver: input.deliver,
    askFirst: input.askFirst,
  }
}

// ---- The next run, in the schedule's own zone ----

/** How far `zone` is ahead of UTC at `instant`, in milliseconds. */
function zoneOffset(instant: number, zone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(instant))
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value)
  const local = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second")
  )
  return local - Math.floor(instant / 1000) * 1000
}

/** The instant a wall-clock time in `zone` happens (a time skipped by a clock change moves on by the gap). */
function zonedInstant(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  zone: string
) {
  const wall = Date.UTC(year, month, day, hour, minute)
  let instant = wall - zoneOffset(wall, zone)
  instant = wall - zoneOffset(instant, zone)
  return instant
}

/** When a schedule runs next after `from`. */
export function nextScheduleRun(
  rule: Pick<ScheduleRecord, "repeat" | "day" | "time" | "timeZone">,
  from: Date
): Date {
  const [hour, minute] = rule.time.split(":").map(Number) as [number, number]
  const today = new Date(
    from.getTime() + zoneOffset(from.getTime(), rule.timeZone)
  )
  for (let offset = 0; offset < 64; offset++) {
    // A calendar day in the schedule's zone, walked in UTC so no clock change shifts it.
    const date = new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate() + offset
      )
    )
    const weekday = (date.getUTCDay() + 6) % 7 // 0 = Monday
    const lastOfMonth = new Date(date.getTime() + 86_400_000).getUTCDate() === 1
    const matches =
      rule.repeat === "daily" ||
      (rule.repeat === "weekdays" && weekday < 5) ||
      (rule.repeat === "weekly" && SCHEDULE_DAYS[weekday] === rule.day) ||
      (rule.repeat === "monthly" && lastOfMonth)
    if (!matches) continue
    const at = zonedInstant(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      hour,
      minute,
      rule.timeZone
    )
    if (at > from.getTime()) return new Date(at)
  }
  throw new Error("No run within two months")
}

// ---- Reads and writes ----

const mine = (organizationId: string, userId: string, id: string) =>
  and(
    eq(schedule.organizationId, organizationId),
    eq(schedule.userId, userId),
    eq(schedule.id, id)
  )

async function assertMember(db: Db, organizationId: string, userId: string) {
  const [row] = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId))
    )
    .limit(1)
  if (!row) throw new Error("Not a member of this workspace")
}

const columns = {
  id: schedule.id,
  task: schedule.task,
  repeat: schedule.repeat,
  day: schedule.day,
  time: schedule.time,
  timeZone: schedule.timeZone,
  deliver: schedule.deliver,
  askFirst: schedule.askFirst,
  active: schedule.active,
}

type Row = {
  id: string
  task: string
  repeat: ScheduleRepeat
  day: string | null
  time: string
  timeZone: string
  deliver: ScheduleDeliver
  askFirst: boolean
  active: boolean
}

function record(
  row: Row,
  last: ScheduleRecord["last"],
  now: Date
): ScheduleRecord {
  const base = { ...row, day: row.day as ScheduleDay | null }
  return {
    ...base,
    next: row.active ? nextScheduleRun(base, now) : null,
    last,
  }
}

async function lastRuns(db: Db, organizationId: string, ids: string[]) {
  if (ids.length === 0) return new Map<string, ScheduleRecord["last"]>()
  const rows = await db
    .selectDistinctOn([scheduleRun.scheduleId], {
      scheduleId: scheduleRun.scheduleId,
      status: scheduleRun.status,
      at: scheduleRun.startedAt,
      answer: scheduleRun.answer,
    })
    .from(scheduleRun)
    .where(
      and(
        eq(scheduleRun.organizationId, organizationId),
        inArray(scheduleRun.scheduleId, ids)
      )
    )
    .orderBy(scheduleRun.scheduleId, desc(scheduleRun.startedAt))
  return new Map(
    rows.map((row) => [
      row.scheduleId,
      {
        status: row.status,
        at: new Date(row.at),
        answered: row.answer !== null,
      },
    ])
  )
}

/** The person's schedules in the workspace, oldest first, each with its next and its last run. */
export async function listSchedules(
  db: Db,
  organizationId: string,
  userId: string,
  now: Date = new Date()
): Promise<ScheduleRecord[]> {
  const rows = await db
    .select(columns)
    .from(schedule)
    .where(
      and(
        eq(schedule.organizationId, organizationId),
        eq(schedule.userId, userId)
      )
    )
    .orderBy(asc(schedule.createdAt), asc(schedule.id))
  const last = await lastRuns(
    db,
    organizationId,
    rows.map((row) => row.id)
  )
  return rows.map((row) => record(row, last.get(row.id) ?? null, now))
}

/** One of the person's schedules; null when it is not theirs in this workspace. */
export async function getSchedule(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  now: Date = new Date()
): Promise<ScheduleRecord | null> {
  const [row] = await db
    .select(columns)
    .from(schedule)
    .where(mine(organizationId, userId, id))
    .limit(1)
  if (!row) return null
  const last = await lastRuns(db, organizationId, [id])
  return record(row, last.get(id) ?? null, now)
}

export async function createSchedule(
  db: Db,
  organizationId: string,
  userId: string,
  input: ScheduleInput
): Promise<ScheduleRecord> {
  await assertMember(db, organizationId, userId)
  const values = clean(input)
  const id = crypto.randomUUID()
  await db.insert(schedule).values({
    id,
    organizationId,
    userId,
    ...values,
    active: input.active ?? true,
  })
  return (await getSchedule(db, organizationId, userId, id))!
}

/** Changes what, when and where; false when the schedule is not the person's in this workspace. */
export async function updateSchedule(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  input: ScheduleInput
): Promise<boolean> {
  const values = clean(input)
  const rows = await db
    .update(schedule)
    .set({
      ...values,
      ...(input.active === undefined ? {} : { active: input.active }),
    })
    .where(mine(organizationId, userId, id))
    .returning({ id: schedule.id })
  return rows.length > 0
}

/** Pauses or resumes; nothing runs while a schedule is off. */
export async function setScheduleActive(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  active: boolean
): Promise<boolean> {
  const rows = await db
    .update(schedule)
    .set({ active })
    .where(mine(organizationId, userId, id))
    .returning({ id: schedule.id })
  return rows.length > 0
}

/** Deletes the schedule and its runs. */
export async function deleteSchedule(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .delete(schedule)
    .where(mine(organizationId, userId, id))
    .returning({ id: schedule.id })
  return rows.length > 0
}

const runColumns = {
  id: scheduleRun.id,
  scheduleId: scheduleRun.scheduleId,
  task: schedule.task,
  status: scheduleRun.status,
  startedAt: scheduleRun.startedAt,
  finishedAt: scheduleRun.finishedAt,
  sentTo: scheduleRun.sentTo,
  output: scheduleRun.output,
  question: scheduleRun.question,
  answer: scheduleRun.answer,
}

const runOf = (row: {
  id: string
  scheduleId: string
  task: string
  status: ScheduleRunStatus
  startedAt: Date
  finishedAt: Date
  sentTo: string | null
  output: string[]
  question: { text: string; options: string[] } | null
  answer: string | null
}): ScheduleRunRecord => ({
  ...row,
  startedAt: new Date(row.startedAt),
  finishedAt: new Date(row.finishedAt),
})

/**
 * The run the page shows: one still waiting for the person's answer first, otherwise the latest of all their
 * schedules. Null before anything has run.
 */
export async function latestScheduleRun(
  db: Db,
  organizationId: string,
  userId: string
): Promise<ScheduleRunRecord | null> {
  const owned = and(
    eq(scheduleRun.organizationId, organizationId),
    eq(schedule.organizationId, organizationId),
    eq(schedule.userId, userId)
  )
  const query = (where: ReturnType<typeof and>) =>
    db
      .select(runColumns)
      .from(scheduleRun)
      .innerJoin(schedule, eq(schedule.id, scheduleRun.scheduleId))
      .where(where)
      .orderBy(desc(scheduleRun.startedAt), desc(scheduleRun.id))
      .limit(1)
  const [waiting] = await query(
    and(owned, eq(scheduleRun.status, "waiting"), isNull(scheduleRun.answer))
  )
  if (waiting) return runOf(waiting)
  const [latest] = await query(owned)
  return latest ? runOf(latest) : null
}

/**
 * Records a run of a schedule in the workspace: what the runner writes when it finishes or stops to ask. Null when
 * the schedule is not in the workspace.
 */
export async function recordScheduleRun(
  db: Db,
  organizationId: string,
  scheduleId: string,
  run: {
    status: ScheduleRunStatus
    startedAt: Date
    finishedAt: Date
    sentTo?: string | null
    output: string[]
    question?: { text: string; options: string[] } | null
  }
): Promise<string | null> {
  const [owner] = await db
    .select({ id: schedule.id })
    .from(schedule)
    .where(
      and(
        eq(schedule.organizationId, organizationId),
        eq(schedule.id, scheduleId)
      )
    )
    .limit(1)
  if (!owner) return null
  const id = crypto.randomUUID()
  await db.insert(scheduleRun).values({
    id,
    organizationId,
    scheduleId,
    status: run.status,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    sentTo: run.sentTo ?? null,
    output: run.output,
    question: run.status === "waiting" ? (run.question ?? null) : null,
  })
  return id
}

/**
 * The person's answer to a run that stopped to ask. The runner picks it up and goes on; the run keeps its question
 * and the answer. False when the run is not theirs, does not wait, or was already answered.
 */
export async function answerScheduleRun(
  db: Db,
  organizationId: string,
  userId: string,
  runId: string,
  answer: string
): Promise<boolean> {
  const text = answer.trim()
  if (!text || text.length > SCHEDULE_ANSWER_MAX_LENGTH)
    throw new ScheduleInputError("answer")
  const [run] = await db
    .select({ id: scheduleRun.id })
    .from(scheduleRun)
    .innerJoin(schedule, eq(schedule.id, scheduleRun.scheduleId))
    .where(
      and(
        eq(scheduleRun.id, runId),
        eq(scheduleRun.organizationId, organizationId),
        eq(schedule.organizationId, organizationId),
        eq(schedule.userId, userId),
        eq(scheduleRun.status, "waiting"),
        isNull(scheduleRun.answer)
      )
    )
    .limit(1)
  if (!run) return false
  const rows = await db
    .update(scheduleRun)
    .set({ answer: text, answeredAt: new Date() })
    .where(and(eq(scheduleRun.id, runId), isNull(scheduleRun.answer)))
    .returning({ id: scheduleRun.id })
  return rows.length > 0
}
