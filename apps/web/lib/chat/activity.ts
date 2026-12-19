import {
  calls,
  showsActivity,
  tasks,
  type CallState,
  type SessionView,
} from "eve/events"

import type {
  ActivityState,
  ActivityStep,
  ActivitySubtask,
} from "@/components/screens/chat/b2-activity"

// B2's activity panel (T28's, our own): what Eve did in this chat, read from the session's own view, the same one the
// conversation draws. The steps are the calls Eve made that a reader of activity shows (not eve's own task controls,
// not a tool that hides itself); the subtasks are the tasks the session started, a helper agent's or a long tool's.

const seconds = (startedAt?: string, endedAt?: string) => {
  if (!startedAt || !endedAt) return undefined
  const ms = Date.parse(endedAt) - Date.parse(startedAt)
  return Number.isFinite(ms) && ms >= 0 ? ms / 1000 : undefined
}

const STEP_STATE: Record<CallState, ActivityState> = {
  requested: "running",
  running: "running",
  approval: "waiting",
  blocked: "waiting",
  completed: "done",
  failed: "failed",
  rejected: "stopped",
  cancelled: "stopped",
}

/** The calls, in the order Eve made them. */
export function stepsOf(view: SessionView): ActivityStep[] {
  return calls(view)
    .filter((call) => showsActivity(call))
    .map((call): ActivityStep => {
      const took = seconds(call.startedAt, call.endedAt)
      return {
        id: call.callId,
        label: call.label || call.name,
        state: STEP_STATE[call.state],
        ...(took === undefined ? {} : { seconds: took }),
      }
    })
}

/** The tasks, in the order they started. */
export function subtasksOf(view: SessionView): ActivitySubtask[] {
  return tasks(view).map((task): ActivitySubtask => {
    const took = seconds(task.startedAt, task.endedAt)
    return {
      id: task.taskId,
      name: task.name,
      kind: task.kind === "agent" ? "agent" : "tool",
      state:
        task.status === "running"
          ? "running"
          : task.outcome === "completed"
            ? "done"
            : task.outcome === "failed"
              ? "failed"
              : "stopped",
      ...(took === undefined ? {} : { seconds: took }),
    }
  })
}
