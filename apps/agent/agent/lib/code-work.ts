import type { SessionAuthContext } from "eve/context"

import { accessHere } from "./access"
import { personAuth } from "./channels/people"
import { sandboxName } from "./code-runs"
import { stopCodeSandbox } from "./code-sandbox"
import {
  markReadyForReview,
  repoToken,
  workspaceInstallation,
} from "./github-app"

// What a person does to a coding task on its page (E4), carried to the sandbox and to GitHub: a stop stops the task's
// sandbox, a pull request marked ready leaves draft on GitHub, and a task run again starts in a new session of its own,
// as the person who started it. The page asks for it at once (POST /eve/v1/code-work/:id); a schedule picks up any
// restart that was missed. Everything is read from the database, so asking again, or for a task that is not there,
// changes nothing; a restart is taken up once.

export type CodeRestart = {
  runId: string
  auth: SessionAuthContext
  title: string
  message: string
  key: string
}

/** Carries the task's state to the sandbox and GitHub; the turn that runs it again, when it is waiting for one. */
export async function carryCodeRun(id: string): Promise<CodeRestart | null> {
  if (!process.env.DATABASE_URL || !/^[\w-]{1,64}$/.test(id)) return null
  const { findCodeRun, findWorkspaceMember, getDb, takeUpCodeRestart } =
    await import("@eve-super-agent/db")
  const db = getDb()
  const run = await findCodeRun(db, id)
  if (!run) return null
  if (run.status === "failed" && run.failureCode === "stopped")
    await stopCodeSandbox(sandboxName(run.id))
  if (run.pullRequest?.state === "open")
    try {
      const installation = await workspaceInstallation(run.organizationId)
      if (installation)
        await markReadyForReview(
          await repoToken(installation, run.repo),
          run.repo,
          run.pullRequest.number
        )
    } catch (error) {
      console.error("[code] ready for review", error)
    }
  if (!run.restartRequestedAt || !run.startedBy) return null
  const person = await findWorkspaceMember(
    db,
    run.organizationId,
    run.startedBy
  )
  if (!person) return null
  const access = await accessHere(run.organizationId, "web", person)
  if (!access) return null
  const taken = await takeUpCodeRestart(db, run.id)
  if (!taken) return null
  return {
    runId: run.id,
    key: `code-restart:${run.id}:${taken.startedAt.toISOString()}`,
    title: run.title,
    auth: personAuth("web", run.organizationId, person, { access }),
    message: [
      `${person.name} ran the coding task "${run.title}" on ${run.repo} again from its page.`,
      `Call code_start with id ${run.id}: it clones the repository again on the branch ${run.branch}.`,
      "Then do the task from the start, run its checks and open the draft pull request.",
    ].join(" "),
  }
}
