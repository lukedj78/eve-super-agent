import "server-only"

import {
  countApiRequest,
  getDb,
  TaskInputError,
  type TaskAssignee,
  type TaskRecord,
} from "@eve-super-agent/db"
import { NextResponse } from "next/server"

import { getSessionTenant } from "@/lib/session"

// The tasks API (E2 documents it): the same task list as the tasks page (E1), for the workspace the session is active in.
// It authenticates by the session cookie only, so a call from another site must not ride on it: a write whose Origin is
// not this app's is refused, and a body has to be JSON (which a plain HTML form cannot send).

/** A task as the API answers it. */
export type ApiTask = {
  id: string
  title: string
  notes: string | null
  status: "open" | "done"
  /** The day it is due ("2026-12-19"), or null. */
  due: string | null
  /** A person of the workspace, Eve, or null for nobody. */
  owner: { type: "person"; id: string; name: string } | { type: "agent" } | null
  created_by:
    { type: "person"; id: string; name: string } | { type: "agent" } | null
  created_at: string
  completed_at: string | null
}

const who = (person: TaskRecord["assignee"]) =>
  person === null
    ? null
    : person.kind === "agent"
      ? { type: "agent" as const }
      : { type: "person" as const, id: person.id, name: person.name }

export function apiTask(task: TaskRecord): ApiTask {
  return {
    id: task.id,
    title: task.title,
    notes: task.notes,
    status: task.status,
    due: task.dueOn,
    owner: who(task.assignee),
    created_by: who(task.createdBy),
    created_at: task.createdAt.toISOString(),
    completed_at: task.completedAt?.toISOString() ?? null,
  }
}

export const problem = (status: number, error: string, field?: string) =>
  NextResponse.json(field ? { error, field } : { error }, {
    status,
    headers: { "cache-control": "no-store" },
  })

/** The verified tenant, or the answer to give instead (401 signed out or no workspace, 403 from another site). */
export async function tenantFor(request: Request, write: boolean) {
  if (write) {
    const origin = request.headers.get("origin")
    const host =
      request.headers.get("x-forwarded-host") ?? request.headers.get("host")
    if (origin && (!host || safeHost(origin) !== host))
      return { refused: problem(403, "cross_site") }
  }
  const tenant = await getSessionTenant()
  if (!tenant) return { refused: problem(401, "signed_out") }
  // A call the workspace's API answers: the service page counts them (E12).
  await countApiRequest(getDb(), tenant.organizationId)
  return { tenant }
}

function safeHost(origin: string) {
  try {
    return new URL(origin).host
  } catch {
    return null
  }
}

/** The JSON body of a write, or the answer to give instead. */
export async function jsonBody(
  request: Request
): Promise<{ body: Record<string, unknown> } | { refused: NextResponse }> {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return { refused: problem(415, "json_required") }
  const body: unknown = await request.json().catch(() => undefined)
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return { refused: problem(400, "invalid_json") }
  return { body: body as Record<string, unknown> }
}

/** `owner` as the API takes it: a person's user id, "agent", or null for nobody. Undefined: not given. */
export function ownerOf(value: unknown): TaskAssignee | undefined | "invalid" {
  if (value === undefined) return undefined
  if (value === null) return null
  if (value === "agent") return "agent"
  if (typeof value === "string" && value) return { userId: value }
  return "invalid"
}

/** A string field, null to clear it, or undefined when not given. */
export function textOf(value: unknown): string | null | undefined | "invalid" {
  if (value === undefined || value === null) return value
  return typeof value === "string" ? value : "invalid"
}

/** The answer to a write the list refused, named after the field. */
export function refusal(error: unknown) {
  if (error instanceof TaskInputError)
    return problem(
      400,
      "invalid",
      error.code === "dueOn"
        ? "due"
        : error.code === "assignee"
          ? "owner"
          : error.code
    )
  throw error
}
