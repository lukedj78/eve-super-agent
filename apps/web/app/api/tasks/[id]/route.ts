import { deleteTask, getDb, getTask, updateTask } from "@eve-super-agent/db"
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

// GET, PATCH and DELETE /api/tasks/{id}: one task of the workspace the session is active in. A task of another workspace
// is not found, whatever its id. Documented on /api-docs (E2).

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const { tenant, refused } = await tenantFor(request, false)
  if (refused) return refused
  const task = await getTask(getDb(), tenant.organizationId, (await params).id)
  if (!task) return problem(404, "not_found")
  return NextResponse.json(apiTask(task), {
    headers: { "cache-control": "no-store" },
  })
}

export async function PATCH(request: Request, { params }: Context) {
  const { tenant, refused } = await tenantFor(request, true)
  if (refused) return refused
  const parsed = await jsonBody(request)
  if ("refused" in parsed) return parsed.refused
  const { title, notes, due, owner, status } = parsed.body
  if (title !== undefined && typeof title !== "string")
    return problem(400, "invalid", "title")
  if (status !== undefined && status !== "open" && status !== "done")
    return problem(400, "invalid", "status")
  const notesValue = textOf(notes)
  const dueValue = textOf(due)
  const ownerValue = ownerOf(owner)
  if (notesValue === "invalid") return problem(400, "invalid", "notes")
  if (dueValue === "invalid") return problem(400, "invalid", "due")
  if (ownerValue === "invalid") return problem(400, "invalid", "owner")
  try {
    const task = await updateTask(
      getDb(),
      tenant.organizationId,
      (await params).id,
      {
        title,
        notes: notesValue,
        dueOn: dueValue,
        assignee: ownerValue,
        status,
      }
    )
    if (!task) return problem(404, "not_found")
    return NextResponse.json(apiTask(task), {
      headers: { "cache-control": "no-store" },
    })
  } catch (error) {
    return refusal(error)
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const { tenant, refused } = await tenantFor(request, true)
  if (refused) return refused
  if (!(await deleteTask(getDb(), tenant.organizationId, (await params).id)))
    return problem(404, "not_found")
  return new Response(null, { status: 204 })
}
