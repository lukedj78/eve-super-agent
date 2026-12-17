"use client"

import { TasksSkeleton, TasksView } from "@/components/screens/work/e1-tasks"

import { LOAD_ERROR, TASKS } from "../fixtures/work"
import type { BoardArea } from "../registry"

const noop = () => {}
const STATES = ["ready", "loading", "empty", "error"] as const

export const WORK: BoardArea = {
  key: "work",
  label: "E · Work surfaces",
  entries: [
    {
      id: "E1",
      title: "Tasks",
      area: "work",
      route: "/tasks",
      nav: "tasks",
      crumbs: ["Work", "Tasks"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <TasksSkeleton />
        ) : (
          <TasksView
            tasks={state === "empty" ? [] : TASKS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
  ],
}
