"use client"

import { useOptimistic, useState, useTransition } from "react"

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

/** Scheduled tasks (F5) with their writes: the person creates, changes, pauses and deletes their own. */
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
