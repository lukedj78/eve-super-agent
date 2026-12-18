import "server-only"

import {
  getDb,
  latestScheduleRun,
  listSchedules,
  schema,
  type ScheduleRecord,
  type ScheduleRunRecord,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"

import { getSessionTenant } from "@/lib/session"

// What the schedules page reads (F5): the person's own schedules in the workspace the session is active in, the run
// to show under them, and the zone their times read in.

export type SchedulesPage = {
  schedules: ScheduleRecord[]
  run: ScheduleRunRecord | null
  /** The person's zone, from their profile: where "today" and "tomorrow" are. */
  timeZone: string
}

export async function getSchedulesPage(): Promise<SchedulesPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const [schedules, run, [me]] = await Promise.all([
    listSchedules(db, tenant.organizationId, tenant.userId),
    latestScheduleRun(db, tenant.organizationId, tenant.userId),
    db
      .select({ timezone: schema.user.timezone })
      .from(schema.user)
      .where(eq(schema.user.id, tenant.userId))
      .limit(1),
  ])
  return { schedules, run, timeZone: me?.timezone ?? "UTC" }
}

/** The zone a new schedule is saved in: the person's own. */
export async function personTimeZone(userId: string) {
  const [me] = await getDb()
    .select({ timezone: schema.user.timezone })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1)
  return me?.timezone ?? "UTC"
}
