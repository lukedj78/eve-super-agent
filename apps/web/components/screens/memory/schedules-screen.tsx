"use client"

import { useEffect, useOptimistic, useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"

import {
  addSchedule,
  answerRun,
  removeSchedule,
  saveSchedule,
  switchSchedule,
} from "@/lib/schedules/actions"
import type { ActionResult } from "@/lib/settings/actions"

import {
  NEW_SCHEDULE,
  ScheduleDialog,
  SchedulesView,
  type Schedule,
  type ScheduleDraft,
  type ScheduleRun,
} from "./f5-schedules"

/** How long the page waits for a run started with Run now before it stops looking: a run rarely takes longer. */
const RUN_NOW_WAIT_MS = 3 * 60_000
const RUN_NOW_POLL_MS = 5_000

/** What the agent's Run now route answered, as a message key (Screens.F5.errors), or null when the run started. */
async function startRunNow(id: string): Promise<string | null> {
  try {
    const response = await fetch(
      `/eve/v1/schedules/${encodeURIComponent(id)}/run`,
      { method: "POST", credentials: "same-origin" }
    )
    if (response.status === 202) return null
    if (response.status === 401) return "signedOut"
    if (response.status === 404) return "missing"
    return "generic"
  } catch {
    return "generic"
  }
}

/**
 * Scheduled tasks (F5) with their writes: the person creates, changes, pauses and deletes their own, and starts one now
 * through the agent, which records the run when it ends; the page reads again until it shows.
 */
export function SchedulesScreen({
  schedules,
  drafts,
  run,
}: {
  schedules: Schedule[]
  drafts: Record<string, ScheduleDraft>
  run?: ScheduleRun
}) {
  const [dialog, setDialog] = useState<{
    id: string | null
    draft: ScheduleDraft
  } | null>(null)
  const [deletingId, setDeletingId] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const router = useRouter()
  // The schedule started with Run now, and what its last run was then: done when the page shows another.
  const [started, setStarted] = useState<{
    id: string
    name: string
    last?: string
    at: number
  } | null>(null)
  const lastOf = (id: string) => {
    const last = schedules.find((schedule) => schedule.id === id)?.last
    return last ? `${last.status} ${last.when}` : undefined
  }
  const landed = started && lastOf(started.id) !== started.last
  useEffect(() => {
    if (!started || landed) return
    const timer = setInterval(() => {
      if (Date.now() - started.at > RUN_NOW_WAIT_MS) setStarted(null)
      else router.refresh()
    }, RUN_NOW_POLL_MS)
    return () => clearInterval(timer)
  }, [started, landed, router])
  const [answering, startAnswer] = useTransition()
  const [, startTransition] = useTransition()
  // The switch moves at once; the page settles on what the server saved.
  const [shown, toggle] = useOptimistic(
    schedules,
    (current, change: { id: string; active: boolean }) =>
      current.map((schedule) =>
        schedule.id === change.id
          ? { ...schedule, active: change.active }
          : schedule
      )
  )

  const write = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  return (
    <>
      <SchedulesView
        schedules={shown}
        run={run}
        failure={failure}
        started={started && !landed ? started.name : undefined}
        answering={answering}
        deleting={shown.find((schedule) => schedule.id === deletingId)}
        onNew={() => setDialog({ id: null, draft: NEW_SCHEDULE })}
        onOpen={(id) => drafts[id] && setDialog({ id, draft: drafts[id] })}
        onToggle={(id, active) =>
          write(async () => {
            toggle({ id, active })
            return switchSchedule(id, active)
          })
        }
        onRunNow={(id) => {
          const schedule = shown.find((item) => item.id === id)
          if (!schedule) return
          setFailure(null)
          void startRunNow(id).then((error) => {
            if (error) setFailure(error)
            else
              setStarted({
                id,
                name: schedule.name,
                last: lastOf(id),
                at: Date.now(),
              })
          })
        }}
        onDelete={setDeletingId}
        onCancelDelete={() => setDeletingId(undefined)}
        onConfirmDelete={(id) => {
          setDeletingId(undefined)
          write(() => removeSchedule(id))
        }}
        onAnswer={(answer) => {
          if (!run?.id) return
          const runId = run.id
          setFailure(null)
          startAnswer(async () => {
            const result = await answerRun(runId, answer)
            if (!result.ok) setFailure(result.error)
          })
        }}
      />
      <ScheduleDialog
        schedule={dialog?.draft ?? null}
        mode={dialog?.id ? "edit" : "new"}
        onClose={() => setDialog(null)}
        onSave={(draft) =>
          dialog?.id ? saveSchedule(dialog.id, draft) : addSchedule(draft)
        }
      />
    </>
  )
}
