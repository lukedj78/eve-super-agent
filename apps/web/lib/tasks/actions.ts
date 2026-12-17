"use server"

import {
  createTask,
  deleteTask,
  getDb,
  TaskInputError,
  updateTask,
  type TaskAssignee,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The tasks page's writes (E1). Every member of the workspace may add, change and delete its tasks; the workspace is the
// one the session is active in, never an id from the page. The answer names a message key (Screens.E1.errors), never a
// technical message.

const fail = (error: string): ActionResult => ({ ok: false, error })

/** The owner as the page sends it: a person's user id, "agent", or "" for nobody. */
export type OwnerChoice = string

function assigneeOf(owner: OwnerChoice): TaskAssignee {
  if (owner === "agent") return "agent"
  return owner ? { userId: owner } : null
}

async function write(
  run: (organizationId: string, userId: string) => Promise<boolean>
): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  try {
    if (!(await run(tenant.organizationId, tenant.userId)))
      return fail("missing")
  } catch (error) {
    if (error instanceof TaskInputError) return fail(error.code)
    console.error("[tasks] write failed", error)
    return fail("generic")
  }
  revalidatePath("/tasks", "page")
  return { ok: true }
}

/** Adds a task by its title, for the person who adds it. */
export async function addTask(title: string): Promise<ActionResult> {
  return write(async (org, userId) => {
    await createTask(getDb(), org, { userId }, { title })
    return true
  })
}

export async function setTaskDone(
  id: string,
  done: boolean
): Promise<ActionResult> {
  return write(
    async (org) =>
      (await updateTask(getDb(), org, id, {
        status: done ? "done" : "open",
      })) !== null
  )
}

export async function editTask(
  id: string,
  input: { title: string; owner: OwnerChoice; dueOn: string; notes: string }
): Promise<ActionResult> {
  return write(
    async (org) =>
      (await updateTask(getDb(), org, id, {
        title: input.title,
        assignee: assigneeOf(input.owner),
        dueOn: input.dueOn || null,
        notes: input.notes,
      })) !== null
  )
}

export async function removeTask(id: string): Promise<ActionResult> {
  return write(async (org) => deleteTask(getDb(), org, id))
}
