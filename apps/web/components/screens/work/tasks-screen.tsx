"use client"

import { usePathname, useRouter } from "@/i18n/navigation"
import { addTask, editTask, removeTask, setTaskDone } from "@/lib/tasks/actions"

import {
  TasksView,
  type Task,
  type TaskFilter,
  type TaskPerson,
} from "./e1-tasks"

/** The tasks page's view with its writes and the filter kept in the address (E1). */
export function TasksScreen(props: {
  tasks: Task[]
  total: number
  filter: TaskFilter
  people: TaskPerson[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  return (
    <TasksView
      {...props}
      onFilterChange={(filter) =>
        router.replace(
          filter === "open" ? pathname : `${pathname}?filter=${filter}`
        )
      }
      onAdd={addTask}
      onSetDone={setTaskDone}
      onEdit={editTask}
      onDelete={removeTask}
    />
  )
}
