import { createTask, getDb, listTasks } from "@eve-super-agent/db"
import { NextResponse } from "next/server"

import {
  apiTask,
  jsonBody,
  ownerOf,
  problem,
  refusal,
  tenantFor,
  textOf,
} from "@/lib/api/tasks"

// GET /api/tasks?status=open|done: the workspace's tasks. POST /api/tasks: adds one. Documented on /api-docs (E2).

export async function GET(request: Request) {
  const { tenant, refused } = await tenantFor(request, false)
  if (refused) return refused
  const status = new URL(request.url).searchParams.get("status") ?? "all"
  if (status !== "all" && status !== "open" && status !== "done")
    return problem(400, "invalid", "status")
  const tasks = await listTasks(getDb(), tenant.organizationId, status)
  return NextResponse.json(
    { tasks: tasks.map(apiTask) },
    { headers: { "cache-control": "no-store" } }
  )
}

export async function POST(request: Request) {
  const { tenant, refused } = await tenantFor(request, true)
  if (refused) return refused
  const parsed = await jsonBody(request)
  if ("refused" in parsed) return parsed.refused
  const { title, notes, due, owner } = parsed.body
  if (typeof title !== "string") return problem(400, "invalid", "title")
  const notesValue = textOf(notes)
  const dueValue = textOf(due)
  const ownerValue = ownerOf(owner)
  if (notesValue === "invalid") return problem(400, "invalid", "notes")
  if (dueValue === "invalid") return problem(400, "invalid", "due")
  if (ownerValue === "invalid") return problem(400, "invalid", "owner")
  try {
    const task = await createTask(
      getDb(),
      tenant.organizationId,
      { userId: tenant.userId },
      { title, notes: notesValue, dueOn: dueValue, assignee: ownerValue }
    )
    return NextResponse.json(apiTask(task), {
      status: 201,
      headers: { "cache-control": "no-store" },
    })
  } catch (error) {
    return refusal(error)
  }
}
