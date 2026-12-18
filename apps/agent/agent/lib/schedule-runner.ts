import {
  answeredScheduleRuns,
  type AnsweredScheduleRun,
  claimScheduleRun,
  continueScheduleRun,
  type DueScheduleRun,
  dueScheduleRuns,
  getDb,
  type ScheduleRunResult,
  schema,
} from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import type { AuthResult } from "eve/channels/auth"
import type { Delivery, DeliveryResult } from "eve/sessions"

import { workspaceSubject } from "./app-auth"

// The schedules runner (F5): starts each due schedule as its own person in its own workspace, records the run on the
// schedules page, and carries on a run that stopped to ask once the person answered there. Every run is a session on the
// `schedules` channel at the address `run:<run id>`, so a run and its answer reach the same conversation, and two ticks
// that claim the same run reach one session (the idempotency key) and record one row (the run id).

/** Starts or continues the session of one run. The schedule handler and the Run now route each pass their own. */
export type RunSender = (
  runId: string,
  message: string,
  options: { auth: AuthResult; idempotencyKey: string }
) => Promise<Delivery>

/** The longest a run's output may be on the page; the rest stays in the session. */
const OUTPUT_MAX = 4_000

/** The person as route auth would see them in the app, if they are still a member of the workspace; else null. */
export async function personAuth(
  organizationId: string,
  userId: string
): Promise<AuthResult | null> {
  const [row] = await getDb()
    .select({ role: schema.member.role })
    .from(schema.member)
    .where(
      and(
        eq(schema.member.organizationId, organizationId),
        eq(schema.member.userId, userId)
      )
    )
    .limit(1)
  if (!row) return null
  return {
    authenticator: "app",
    issuer: "eve-super-agent",
    principalId: userId,
    principalType: "user",
    subject: workspaceSubject(organizationId, userId),
    attributes: { tenantId: organizationId, role: row.role },
  }
}

/** What the run asks the agent: the person's task, and that nobody is watching the chat while it runs. */
export function runMessage(run: Pick<DueScheduleRun, "task" | "askFirst">) {
  return [
    "Scheduled task, set by the person you work for. Do it now and reply with the result, ready to read.",
    run.askFirst
      ? "Before you send, post, buy or change anything outside this chat, stop and ask."
      : "Ask only where a tool asks for a yes.",
    "",
    run.task,
  ].join("\n")
}

/** A finished delivery as a run on the schedules page: done with the reply, waiting with the question, or failed. */
export function runResult(result: DeliveryResult): ScheduleRunResult {
  if (result.status === "failed")
    return { status: "failed", output: [result.error.message] }
  const open = result.interactions.find((i) => i.status === "open")
  const output = result.reply?.trim()
    ? [result.reply.trim().slice(0, OUTPUT_MAX)]
    : []
  if (open)
    return {
      status: "waiting",
      output,
      question: {
        text: open.request.prompt,
        options: (open.request.options ?? []).map((o) => o.label),
      },
    }
  return { status: "done", output }
}

/** Runs one due schedule and records it. False when another tick already recorded this run, or nobody may run it. */
export async function startRun(
  send: RunSender,
  run: DueScheduleRun
): Promise<boolean> {
  const auth = await personAuth(run.organizationId, run.userId)
  if (!auth) return false
  const startedAt = new Date()
  let result: ScheduleRunResult
  try {
    const delivery = await send(run.runId, runMessage(run), {
      auth,
      idempotencyKey: `schedule:${run.runId}`,
    })
    result = runResult(await delivery.result())
  } catch (error) {
    console.error("[schedules] run failed", run.runId, error)
    result = { status: "failed", output: ["The run could not start."] }
  }
  return claimScheduleRun(
    getDb(),
    run.organizationId,
    run.scheduleId,
    run.runId,
    { ...result, startedAt, finishedAt: new Date() }
  )
}

/** The answer as the agent reads it: the option's own label when it names one, so it answers the waiting approval. */
export function answerText(
  run: Pick<AnsweredScheduleRun, "answer" | "question">
) {
  const wanted = run.answer.trim().toLowerCase()
  return (
    run.question.options.find((o) => o.trim().toLowerCase() === wanted) ??
    run.answer.trim()
  )
}

/** Carries on a run the person answered, and records what it did next. */
export async function continueRun(
  send: RunSender,
  run: AnsweredScheduleRun
): Promise<boolean> {
  const auth = await personAuth(run.organizationId, run.userId)
  if (!auth) return false
  let result: ScheduleRunResult
  try {
    const delivery = await send(run.runId, answerText(run), {
      auth,
      idempotencyKey: `answer:${run.runId}:${run.answeredAt.toISOString()}`,
    })
    result = runResult(await delivery.result())
  } catch (error) {
    console.error("[schedules] answer failed", run.runId, error)
    result = { status: "failed", output: ["The run could not go on."] }
  }
  return continueScheduleRun(
    getDb(),
    run.organizationId,
    run.runId,
    run.answeredAt,
    { ...result, finishedAt: new Date() }
  )
}

/** One tick: every due run, then every answered one. Each runs on its own, so one failure stops none of the others. */
export async function tick(send: RunSender, now: Date = new Date()) {
  const db = getDb()
  const [due, answered] = await Promise.all([
    dueScheduleRuns(db, now),
    answeredScheduleRuns(db),
  ])
  const results = await Promise.allSettled([
    ...due.map((run) => startRun(send, run)),
    ...answered.map((run) => continueRun(send, run)),
  ])
  return {
    started: due.length,
    continued: answered.length,
    failed: results.filter((r) => r.status === "rejected").length,
  }
}
