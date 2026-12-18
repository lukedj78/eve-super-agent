import "server-only"

import type { ScheduleRecord, ScheduleRunRecord } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type {
  Schedule,
  ScheduleDraft,
  ScheduleRun,
} from "@/components/screens/memory/f5-schedules"

// The schedules page's records in the shape its view draws: how often as it reads ("Every Monday at 08:00"), the next
// run as "Today, 18:00", "Tomorrow, 09:00" or "Dec 21, 08:00" in the person's zone, the last run by its day.

const DAY_MS = 86_400_000

export async function schedulesView(
  records: ScheduleRecord[],
  run: ScheduleRunRecord | null,
  timeZone: string,
  now: Date = new Date()
): Promise<{
  schedules: Schedule[]
  drafts: Record<string, ScheduleDraft>
  run?: ScheduleRun
}> {
  const [t, format] = await Promise.all([
    getTranslations("Screens.F5"),
    getFormatter(),
  ])
  const dayKey = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
  const today = dayKey(now)
  const tomorrow = dayKey(new Date(now.getTime() + DAY_MS))
  const yesterday = dayKey(new Date(now.getTime() - DAY_MS))
  const time = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
  const year = (date: Date) =>
    format.dateTime(date, { timeZone, year: "numeric" })
  const shortDay = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      month: "short",
      day: "numeric",
      ...(year(date) === year(now) ? {} : { year: "numeric" }),
    })
  const next = (date: Date) => {
    const key = dayKey(date)
    if (key === today) return t("todayAt", { time: time(date) })
    if (key === tomorrow) return t("tomorrowAt", { time: time(date) })
    return `${shortDay(date)}, ${time(date)}`
  }
  const when = (date: Date) => {
    const key = dayKey(date)
    if (key === today) return t("today")
    if (key === yesterday) return t("yesterday")
    return shortDay(date)
  }
  // The weekday goes in as its key: each language words "every Monday" its own way.
  const cadence = (record: ScheduleRecord) =>
    t(`cadence.${record.repeat}`, { time: record.time, day: record.day ?? "" })
  const schedules = records.map((record): Schedule => ({
    id: record.id,
    name: record.task,
    cadence: cadence(record),
    next: record.next ? next(record.next) : "",
    last: record.last
      ? {
          status: record.last.status,
          when: when(record.last.at),
          answered: record.last.status === "waiting" && record.last.answered,
        }
      : undefined,
    active: record.active,
  }))
  const drafts = Object.fromEntries(
    records.map((record) => [
      record.id,
      {
        task: record.task,
        repeat: record.repeat,
        day: record.day ?? "mon",
        time: record.time,
        deliver: record.deliver,
        askFirst: record.askFirst,
      } satisfies ScheduleDraft,
    ])
  )
  return {
    schedules,
    drafts,
    run: run
      ? {
          id: run.id,
          scheduleId: run.scheduleId,
          name: run.task,
          when: `${format.dateTime(run.startedAt, {
            timeZone,
            weekday: "long",
            month: "short",
            day: "numeric",
          })}, ${time(run.startedAt)}`,
          duration: t("duration", {
            minutes: Math.round(
              (run.finishedAt.getTime() - run.startedAt.getTime()) / 60_000
            ),
          }),
          status: run.status,
          sentTo: run.sentTo ?? undefined,
          output: run.output,
          question: run.question ?? undefined,
          answer: run.answer ?? undefined,
        }
      : undefined,
  }
}
