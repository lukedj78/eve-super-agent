"use server"

import {
  answerScheduleRun,
  createSchedule,
  deleteSchedule,
  getDb,
  ScheduleInputError,
  setScheduleActive,
  updateSchedule,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import type { ScheduleDraft } from "@/components/screens/memory/f5-schedules"
import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

import { personTimeZone } from "./data"

// The schedules page's writes (F5). A schedule is its maker's own: every call reads the tenant and the person again
// from the session, and the database finds the schedule only for them in that workspace. The answer names a message
// key (Screens.F5.errors), never a technical message. The run itself is the agent's: Run now calls its route from the
// page (POST /eve/v1/schedules/:id/run), and the agent records the run.

const fail = (error: string) => ({ ok: false as const, error })

async function run(
  write: (tenant: {
    organizationId: string
    userId: string
  }) => Promise<boolean | unknown>
): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  try {
    const value = await write(tenant)
    if (value === false || value === null) return fail("missing")
    revalidatePath("/schedules", "page")
    return { ok: true }
  } catch (error) {
    if (error instanceof ScheduleInputError) return fail(error.code)
    console.error("[schedules] write failed", error)
    return fail("generic")
  }
}

const input = async (userId: string, draft: ScheduleDraft) => ({
  task: draft.task,
  repeat: draft.repeat,
  day: draft.day,
  time: draft.time,
  deliver: draft.deliver,
  askFirst: draft.askFirst,
  // Saved in the person's zone, so 08:00 stays their 08:00.
  timeZone: await personTimeZone(userId),
})

export async function addSchedule(draft: ScheduleDraft) {
  return run(async (t) =>
    createSchedule(
      getDb(),
      t.organizationId,
      t.userId,
      await input(t.userId, draft)
    )
  )
}

export async function saveSchedule(id: string, draft: ScheduleDraft) {
  return run(async (t) =>
    updateSchedule(
      getDb(),
      t.organizationId,
      t.userId,
      id,
      await input(t.userId, draft)
    )
  )
}

export async function switchSchedule(id: string, active: boolean) {
  return run((t) =>
    setScheduleActive(getDb(), t.organizationId, t.userId, id, active)
  )
}

export async function removeSchedule(id: string) {
  return run((t) => deleteSchedule(getDb(), t.organizationId, t.userId, id))
}

export async function answerRun(runId: string, answer: string) {
  return run((t) =>
    answerScheduleRun(getDb(), t.organizationId, t.userId, runId, answer)
  )
}
