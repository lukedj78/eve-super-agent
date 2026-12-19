import { randomUUID } from "node:crypto"

import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import { user } from "./schema/auth.ts"
import {
  codeRun,
  contentDraft,
  investigation,
  type CodeCheckRecord,
  type ContentBlockRecord,
  type ContentVerdictRecord,
  type DiffFileRecord,
  type EvidenceRecord,
  type WorkStepRecord,
} from "./schema/work-runs.ts"

// The work Eve does from a chat (E4, E6, E8). Every function takes the tenant that route auth verified and narrows every
// query to it. The agent (a separate step) writes with the `record*` functions; the pages read, and the person who
// started a coding task, or an admin, stops it, restarts it or marks its pull request ready.

export type CodeRunRecord = typeof codeRun.$inferSelect & {
  startedByName: string | null
}

export async function getCodeRun(
  db: Db,
  organizationId: string,
  id: string
): Promise<CodeRunRecord | null> {
  const [row] = await db
    .select({ run: codeRun, startedByName: user.name })
    .from(codeRun)
    .leftJoin(user, eq(user.id, codeRun.startedBy))
    .where(
      and(eq(codeRun.organizationId, organizationId), eq(codeRun.id, String(id)))
    )
  return row ? { ...row.run, startedByName: row.startedByName } : null
}

export async function recordCodeRun(
  db: Db,
  organizationId: string,
  input: {
    startedBy?: string | null
    sessionId?: string | null
    title: string
    task?: string | null
    repo: string
    branch: string
    model: string
    status: CodeRunRecord["status"]
    steps?: WorkStepRecord[]
    files?: DiffFileRecord[]
    pullRequest?: CodeRunRecord["pullRequest"]
    checks?: CodeCheckRecord[]
    failure?: string | null
    startedAt?: Date
    /** The investigation it starts from (C-4): it must be this workspace's. */
    investigationId?: string | null
  }
): Promise<string> {
  if (input.investigationId) {
    const [found] = await db
      .select({ id: investigation.id })
      .from(investigation)
      .where(
        and(
          eq(investigation.organizationId, organizationId),
          eq(investigation.id, String(input.investigationId))
        )
      )
    if (!found) throw new Error("No investigation in this workspace has that id.")
  }
  const id = randomUUID()
  await db.insert(codeRun).values({
    id,
    organizationId,
    startedBy: input.startedBy ?? null,
    sessionId: input.sessionId ?? null,
    title: input.title.slice(0, 300),
    task: input.task?.slice(0, 8000) ?? null,
    repo: input.repo.slice(0, 140),
    branch: input.branch.slice(0, 200),
    model: input.model.slice(0, 80),
    status: input.status,
    steps: input.steps ?? [],
    files: input.files ?? [],
    pullRequest: input.pullRequest ?? null,
    checks: input.checks ?? [],
    failure: input.failure ?? null,
    startedAt: input.startedAt ?? new Date(),
    investigationId: input.investigationId ?? null,
  })
  return id
}

/** The coding tasks started from an investigation (C-4), the newest first, for its page. */
export async function listInvestigationCodeRuns(
  db: Db,
  organizationId: string,
  investigationId: string
): Promise<
  Pick<CodeRunRecord, "id" | "title" | "repo" | "status" | "pullRequest">[]
> {
  return db
    .select({
      id: codeRun.id,
      title: codeRun.title,
      repo: codeRun.repo,
      status: codeRun.status,
      pullRequest: codeRun.pullRequest,
    })
    .from(codeRun)
    .where(
      and(
        eq(codeRun.organizationId, organizationId),
        eq(codeRun.investigationId, String(investigationId))
      )
    )
    .orderBy(desc(codeRun.startedAt))
    .limit(20)
}

/** Who may change a coding task: the person who started it, or an admin of the workspace. */
const mayChange = (
  run: CodeRunRecord,
  caller: { userId: string; manager: boolean }
) => caller.manager || run.startedBy === caller.userId

/** Stops a coding task that runs: it ends as failed, stopped by a person. */
export async function stopCodeRun(
  db: Db,
  organizationId: string,
  caller: { userId: string; manager: boolean },
  id: string
): Promise<boolean> {
  const run = await getCodeRun(db, organizationId, id)
  if (!run || run.status !== "running" || !mayChange(run, caller)) return false
  await db
    .update(codeRun)
    .set({
      status: "failed",
      failure: null,
      failureCode: "stopped",
      steps: run.steps.map((step) =>
        step.status === "running" ? { ...step, status: "error" as const } : step
      ),
    })
    .where(eq(codeRun.id, run.id))
  return true
}

/** Runs a failed coding task again, from the start, on the same branch. */
export async function restartCodeRun(
  db: Db,
  organizationId: string,
  caller: { userId: string; manager: boolean },
  id: string
): Promise<boolean> {
  const run = await getCodeRun(db, organizationId, id)
  if (!run || run.status !== "failed" || !mayChange(run, caller)) return false
  await db
    .update(codeRun)
    .set({
      status: "running",
      failure: null,
      failureCode: null,
      steps: [],
      checks: [],
      startedAt: new Date(),
      restartRequestedAt: new Date(),
    })
    .where(eq(codeRun.id, run.id))
  return true
}

/**
 * The agent writes a coding task as it works (P-8): its steps, the files it changed, the checks, the pull request, how
 * it ended. Only a task of this workspace, and only while it runs, unless `ending` says the agent is closing it.
 */
export async function updateCodeRun(
  db: Db,
  organizationId: string,
  id: string,
  change: {
    steps?: WorkStepRecord[]
    files?: DiffFileRecord[]
    checks?: CodeCheckRecord[]
    pullRequest?: CodeRunRecord["pullRequest"]
    status?: CodeRunRecord["status"]
    failure?: string | null
  }
): Promise<boolean> {
  const updated = await db
    .update(codeRun)
    .set({
      ...(change.steps ? { steps: change.steps.slice(-60) } : {}),
      ...(change.files ? { files: change.files } : {}),
      ...(change.checks ? { checks: change.checks.slice(0, 20) } : {}),
      ...(change.pullRequest !== undefined
        ? { pullRequest: change.pullRequest }
        : {}),
      ...(change.status ? { status: change.status } : {}),
      ...(change.failure !== undefined
        ? { failure: change.failure?.slice(0, 1000) ?? null }
        : {}),
    })
    .where(
      and(
        eq(codeRun.organizationId, organizationId),
        eq(codeRun.id, String(id)),
        eq(codeRun.status, "running")
      )
    )
    .returning({ id: codeRun.id })
  return updated.length > 0
}

/** A coding task by its id alone, for the agent carrying a change made on its page (the id comes from the app). */
export async function findCodeRun(
  db: Db,
  id: string
): Promise<CodeRunRecord | null> {
  const [row] = await db
    .select({ organizationId: codeRun.organizationId })
    .from(codeRun)
    .where(eq(codeRun.id, String(id)))
  return row ? getCodeRun(db, row.organizationId, String(id)) : null
}

/** The coding tasks asked to run again and not yet taken up, oldest first (the agent's sweep). */
export async function pendingCodeRestarts(db: Db): Promise<string[]> {
  const rows = await db
    .select({ id: codeRun.id })
    .from(codeRun)
    .where(
      and(isNotNull(codeRun.restartRequestedAt), eq(codeRun.status, "running"))
    )
    .orderBy(asc(codeRun.restartRequestedAt))
    .limit(20)
  return rows.map((row) => row.id)
}

/** Takes up a restart once: the task, when it was waiting to run again and nobody took it up before. */
export async function takeUpCodeRestart(
  db: Db,
  id: string
): Promise<CodeRunRecord | null> {
  const [row] = await db
    .update(codeRun)
    .set({ restartRequestedAt: null })
    .where(
      and(
        eq(codeRun.id, String(id)),
        isNotNull(codeRun.restartRequestedAt),
        eq(codeRun.status, "running")
      )
    )
    .returning({ organizationId: codeRun.organizationId })
  return row ? getCodeRun(db, row.organizationId, String(id)) : null
}

/** Marks the task's draft pull request ready for review; the agent does it on GitHub (a separate step). */
export async function markCodeRunReady(
  db: Db,
  organizationId: string,
  caller: { userId: string; manager: boolean },
  id: string
): Promise<boolean> {
  const run = await getCodeRun(db, organizationId, id)
  if (
    !run ||
    run.status === "failed" ||
    run.pullRequest?.state !== "draft" ||
    !mayChange(run, caller)
  )
    return false
  await db
    .update(codeRun)
    .set({ pullRequest: { ...run.pullRequest, state: "open" } })
    .where(eq(codeRun.id, run.id))
  return true
}

export type InvestigationRecord = typeof investigation.$inferSelect & {
  askedByName: string | null
}

export async function getInvestigation(
  db: Db,
  organizationId: string,
  id: string
): Promise<InvestigationRecord | null> {
  const [row] = await db
    .select({ found: investigation, askedByName: user.name })
    .from(investigation)
    .leftJoin(user, eq(user.id, investigation.askedBy))
    .where(
      and(
        eq(investigation.organizationId, organizationId),
        eq(investigation.id, String(id))
      )
    )
  return row ? { ...row.found, askedByName: row.askedByName } : null
}

export async function recordInvestigation(
  db: Db,
  organizationId: string,
  input: {
    askedBy?: string | null
    question: string
    place: string
    status: InvestigationRecord["status"]
    conclusion?: InvestigationRecord["conclusion"]
    evidence?: EvidenceRecord[]
    steps?: WorkStepRecord[]
    planned?: number | null
    askedAt?: Date
  }
): Promise<string> {
  const id = randomUUID()
  await db.insert(investigation).values({
    id,
    organizationId,
    askedBy: input.askedBy ?? null,
    question: input.question.slice(0, 500),
    place: input.place.slice(0, 120),
    status: input.status,
    conclusion: input.conclusion ?? null,
    evidence: input.evidence ?? [],
    steps: input.steps ?? [],
    planned: input.planned ?? null,
    askedAt: input.askedAt ?? new Date(),
  })
  return id
}

/**
 * Eve's later word on an investigation it is running (E6): the status, conclusion, evidence and steps so far, in the
 * workspace that asked. False when there is no such investigation there.
 */
export async function updateInvestigation(
  db: Db,
  organizationId: string,
  id: string,
  input: {
    status: InvestigationRecord["status"]
    conclusion?: InvestigationRecord["conclusion"]
    evidence: EvidenceRecord[]
    steps: WorkStepRecord[]
    planned?: number | null
  }
): Promise<boolean> {
  const rows = await db
    .update(investigation)
    .set({
      status: input.status,
      conclusion: input.conclusion ?? null,
      evidence: input.evidence,
      steps: input.steps,
      ...(input.planned === undefined ? {} : { planned: input.planned }),
    })
    .where(
      and(
        eq(investigation.organizationId, organizationId),
        eq(investigation.id, String(id))
      )
    )
    .returning({ id: investigation.id })
  return rows.length > 0
}

export type ContentDraftRecord = typeof contentDraft.$inferSelect

export async function getContentDraft(
  db: Db,
  organizationId: string,
  id: string
): Promise<ContentDraftRecord | null> {
  const [row] = await db
    .select()
    .from(contentDraft)
    .where(
      and(
        eq(contentDraft.organizationId, organizationId),
        eq(contentDraft.id, String(id))
      )
    )
  return row ?? null
}

export async function recordContentDraft(
  db: Db,
  organizationId: string,
  input: {
    createdBy?: string | null
    title: string
    kind: string
    style: string
    version?: number
    body: ContentBlockRecord[]
    verdict?: ContentVerdictRecord | null
    reviewFailed?: boolean
    editedAt?: Date
  }
): Promise<string> {
  const id = randomUUID()
  await db.insert(contentDraft).values({
    id,
    organizationId,
    createdBy: input.createdBy ?? null,
    title: input.title.slice(0, 300),
    kind: input.kind.slice(0, 60),
    style: input.style.slice(0, 60),
    version: input.version ?? 1,
    body: input.body,
    verdict: input.verdict ?? null,
    reviewFailed: input.reviewFailed ?? false,
    editedAt: input.editedAt ?? new Date(),
  })
  return id
}

/**
 * A new version of a draft (E8): its text and the reviewer's verdict on it replace the last version's, and the version
 * goes up by one. Null when there is no such draft in the workspace.
 */
export async function reviseContentDraft(
  db: Db,
  organizationId: string,
  id: string,
  input: {
    title: string
    body: ContentBlockRecord[]
    verdict?: ContentVerdictRecord | null
    reviewFailed?: boolean
  }
): Promise<number | null> {
  const [row] = await db
    .update(contentDraft)
    .set({
      title: input.title.slice(0, 300),
      body: input.body,
      verdict: input.verdict ?? null,
      reviewFailed: input.reviewFailed ?? false,
      version: sql`${contentDraft.version} + 1`,
      editedAt: new Date(),
    })
    .where(
      and(
        eq(contentDraft.organizationId, organizationId),
        eq(contentDraft.id, String(id))
      )
    )
    .returning({ version: contentDraft.version })
  return row?.version ?? null
}

/** A draft went out to the CMS (E9): where it lives there and which version. False when it is not in the workspace. */
export async function markDraftPublished(
  db: Db,
  organizationId: string,
  id: string,
  input: { ref: string; version: number },
  now: Date = new Date()
): Promise<boolean> {
  const rows = await db
    .update(contentDraft)
    .set({
      publishedRef: input.ref.slice(0, 300),
      publishedVersion: input.version,
      publishedAt: now,
    })
    .where(
      and(
        eq(contentDraft.organizationId, organizationId),
        eq(contentDraft.id, String(id))
      )
    )
    .returning({ id: contentDraft.id })
  return rows.length > 0
}

/** The words of a piece, counted as a reader would: every run of letters or digits. */
export function wordCount(body: readonly ContentBlockRecord[]): number {
  return body.reduce(
    (sum, block) => sum + (block.text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0),
    0
  )
}
