import {
  answerScheduleRun,
  createSchedule,
  deleteSchedule,
  getSchedule,
  latestScheduleRun,
  listSchedules,
  nextScheduleRun,
  recordScheduleRun,
  schema,
  ScheduleInputError,
  setScheduleActive,
  updateSchedule,
  type ScheduleInput,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Scheduled tasks (F5): a schedule and its runs belong to the person who made it, in the workspace it was made in.
// The tenant is always the one the session names, read through getTenantCaller as the pages read it. Two workspaces:
// Alpha (Alice, owner; Mia, member, who is also in Beta) and Beta (Bob, owner).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")

async function signIn(email: string, name: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  expect(response.status).toBe(200)
  return cookieOf(response)
}

async function createWorkspace(cookie: string, name: string) {
  const response = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name, slug: name.toLowerCase() },
      { cookie }
    )
  )
  expect(response.status).toBe(200)
  return ((await response.json()) as { id: string }).id
}

let alpha: string
let beta: string
let aliceId: string
let bobId: string
let miaId: string

const report: ScheduleInput = {
  task: "Weekly metrics report",
  repeat: "weekly",
  day: "mon",
  time: "08:00",
  timeZone: "Europe/Rome",
  deliver: "chat",
  askFirst: true,
}

beforeAll(async () => {
  ctx = await setup()
  const aliceCookie = await signIn("alice@example.com", "Alice Park")
  const bobCookie = await signIn("bob@example.com", "Bob Stone")
  await signIn("mia@example.com", "Mia Ross")
  alpha = await createWorkspace(aliceCookie, "Alpha")
  beta = await createWorkspace(bobCookie, "Beta")
  aliceId = (await getTenantCaller(
    ctx.auth,
    ctx.db,
    new Headers({ cookie: aliceCookie })
  ))!.userId
  bobId = (await getTenantCaller(
    ctx.auth,
    ctx.db,
    new Headers({ cookie: bobCookie })
  ))!.userId
  const [mia] = await ctx.db
    .select()
    .from(schema.user)
    .where(eq(schema.user.email, "mia@example.com"))
  miaId = mia!.id
  for (const organizationId of [alpha, beta])
    await ctx.db.insert(schema.member).values({
      id: `mia-${organizationId}`,
      organizationId,
      userId: miaId,
      role: "member",
      createdAt: new Date(),
    })
})

describe("schedules", () => {
  it("are the person's own, in the workspace where they were made", async () => {
    const mine = await createSchedule(ctx.db, alpha, miaId, report)
    expect(
      (await listSchedules(ctx.db, alpha, miaId)).map((s) => s.id)
    ).toEqual([mine.id])
    // Alice in the same workspace, Mia herself in Beta, Bob in Beta: none of it, whatever the id.
    for (const [organizationId, userId] of [
      [alpha, aliceId],
      [beta, miaId],
      [beta, bobId],
    ] as const) {
      expect(await listSchedules(ctx.db, organizationId, userId)).toEqual([])
      expect(
        await getSchedule(ctx.db, organizationId, userId, mine.id)
      ).toBeNull()
      expect(
        await updateSchedule(ctx.db, organizationId, userId, mine.id, {
          ...report,
          task: "Taken over",
        })
      ).toBe(false)
      expect(
        await setScheduleActive(ctx.db, organizationId, userId, mine.id, false)
      ).toBe(false)
      expect(
        await deleteSchedule(ctx.db, organizationId, userId, mine.id)
      ).toBe(false)
    }
    // The runner records a run only in the schedule's own workspace.
    const at = new Date()
    expect(
      await recordScheduleRun(ctx.db, beta, mine.id, {
        status: "done",
        startedAt: at,
        finishedAt: at,
        output: ["Planted"],
      })
    ).toBeNull()
    const kept = await getSchedule(ctx.db, alpha, miaId, mine.id)
    expect(kept).toMatchObject({ task: "Weekly metrics report", active: true })
    expect(kept?.last).toBeNull()
    // Someone outside the workspace cannot make one there.
    await expect(createSchedule(ctx.db, alpha, bobId, report)).rejects.toThrow()
  })

  it("refuse what they cannot run", async () => {
    const refused = async (input: Partial<ScheduleInput>) => {
      try {
        await createSchedule(ctx.db, alpha, aliceId, { ...report, ...input })
      } catch (error) {
        return error instanceof ScheduleInputError ? error.code : "other"
      }
      return null
    }
    expect(await refused({ task: "   " })).toBe("task")
    expect(await refused({ task: "x".repeat(501) })).toBe("task")
    expect(await refused({ day: null })).toBe("day")
    expect(await refused({ time: "24:00" })).toBe("time")
    expect(await refused({ time: "8:00" })).toBe("time")
    expect(await refused({ timeZone: "Mars/Olympus" })).toBe("zone")
    // A day sent with a daily schedule is dropped, not refused.
    const daily = await createSchedule(ctx.db, alpha, aliceId, {
      ...report,
      repeat: "daily",
      day: "fri",
    })
    expect(daily.day).toBeNull()
  })

  it("pause, change and go, with their runs", async () => {
    const created = await createSchedule(ctx.db, alpha, aliceId, {
      ...report,
      task: "Competitor pricing scan",
    })
    expect(created.next).toBeInstanceOf(Date)
    expect(
      await setScheduleActive(ctx.db, alpha, aliceId, created.id, false)
    ).toBe(true)
    expect(await getSchedule(ctx.db, alpha, aliceId, created.id)).toMatchObject(
      {
        active: false,
        next: null,
      }
    )
    expect(
      await updateSchedule(ctx.db, alpha, aliceId, created.id, {
        ...report,
        task: "Competitor pricing scan, every day",
        repeat: "daily",
      })
    ).toBe(true)
    const changed = await getSchedule(ctx.db, alpha, aliceId, created.id)
    expect(changed).toMatchObject({ repeat: "daily", day: null, active: false })

    const day = (h: number) => new Date(Date.UTC(2026, 11, 14, h))
    await recordScheduleRun(ctx.db, alpha, created.id, {
      status: "done",
      startedAt: day(6),
      finishedAt: day(6),
      sentTo: "#team",
      output: ["Nothing changed."],
    })
    const waiting = await recordScheduleRun(ctx.db, alpha, created.id, {
      status: "waiting",
      startedAt: day(5),
      finishedAt: day(5),
      output: ["Fabrikam added a Team plan."],
      question: { text: "Add it to the report?", options: ["Yes", "No"] },
    })
    expect(
      (await getSchedule(ctx.db, alpha, aliceId, created.id))?.last
    ).toMatchObject({ status: "done" })
    // The run that waits comes first, even when a later one finished.
    expect(await latestScheduleRun(ctx.db, alpha, aliceId)).toMatchObject({
      id: waiting,
      status: "waiting",
      question: { text: "Add it to the report?" },
      answer: null,
    })
    // Mia has run nothing: none of Alice's runs reach her.
    expect(await latestScheduleRun(ctx.db, alpha, miaId)).toBeNull()
    // Only Alice answers, once.
    expect(await answerScheduleRun(ctx.db, alpha, miaId, waiting!, "Yes")).toBe(
      false
    )
    expect(await answerScheduleRun(ctx.db, beta, bobId, waiting!, "Yes")).toBe(
      false
    )
    expect(
      await answerScheduleRun(ctx.db, alpha, aliceId, waiting!, "  Yes  ")
    ).toBe(true)
    expect(
      await answerScheduleRun(ctx.db, alpha, aliceId, waiting!, "No")
    ).toBe(false)
    // Answered, it no longer jumps ahead: the latest run is shown.
    expect(await latestScheduleRun(ctx.db, alpha, aliceId)).toMatchObject({
      status: "done",
    })
    expect(await deleteSchedule(ctx.db, alpha, aliceId, created.id)).toBe(true)
    expect(await getSchedule(ctx.db, alpha, aliceId, created.id)).toBeNull()
  })
})

describe("the next run", () => {
  const rule = (
    repeat: ScheduleInput["repeat"],
    time: string,
    day?: string
  ) => ({
    repeat,
    time,
    day: (day ?? null) as never,
    timeZone: "Europe/Rome",
  })
  // Friday December 18 2026, 10:00 in Rome (09:00 UTC).
  const now = new Date(Date.UTC(2026, 11, 18, 9))

  it("falls on the next matching day, at the local time", () => {
    expect(nextScheduleRun(rule("daily", "07:00"), now).toISOString()).toBe(
      "2026-12-19T06:00:00.000Z"
    )
    expect(nextScheduleRun(rule("daily", "18:00"), now).toISOString()).toBe(
      "2026-12-18T17:00:00.000Z"
    )
    // Weekdays skip Saturday and Sunday.
    expect(nextScheduleRun(rule("weekdays", "09:00"), now).toISOString()).toBe(
      "2026-12-21T08:00:00.000Z"
    )
    expect(
      nextScheduleRun(rule("weekly", "08:00", "mon"), now).toISOString()
    ).toBe("2026-12-21T07:00:00.000Z")
    // Monthly runs on the last day of the month.
    expect(nextScheduleRun(rule("monthly", "16:00"), now).toISOString()).toBe(
      "2026-12-31T15:00:00.000Z"
    )
    expect(
      nextScheduleRun(
        rule("monthly", "16:00"),
        new Date(Date.UTC(2027, 1, 28, 16))
      ).toISOString()
    ).toBe("2027-03-31T14:00:00.000Z")
  })

  it("keeps the local time across a clock change", () => {
    // Rome moves to summer time on March 28 2027: 08:00 local is 07:00 UTC before, 06:00 UTC after.
    const before = new Date(Date.UTC(2027, 2, 27, 12))
    expect(nextScheduleRun(rule("daily", "08:00"), before).toISOString()).toBe(
      "2027-03-28T06:00:00.000Z"
    )
    expect(
      nextScheduleRun(
        { ...rule("daily", "08:00"), timeZone: "America/New_York" },
        new Date(Date.UTC(2026, 11, 18, 3))
      ).toISOString()
    ).toBe("2026-12-18T13:00:00.000Z")
  })
})
