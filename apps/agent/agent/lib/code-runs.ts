import {
  type CodeRunRecord,
  getCodeRun,
  getDb,
  getFactoryRepo,
  getInvestigation,
  listFactoryRepos,
  recordCodeRun,
  recordFactoryPullRequest,
  recordRepoSetup,
  updateCodeRun,
} from "@eve-super-agent/db"

import { moduleOn } from "./capabilities"
import {
  CodeSandboxError,
  type CodeSandbox,
  cloneUrl,
  codeSandboxKind,
  createCodeSandbox,
  openCodeSandbox,
} from "./code-sandbox"
import {
  GitHubError,
  github,
  githubAppConfigured,
  repoToken,
  workspaceInstallation,
} from "./github-app"
import { workspaceToolCaller } from "./knowledge"
import type { TenantCaller } from "./tenant"

// A coding task (E4), as Eve works on it: started from a chat on one of the workspace's repositories (E15), in its own
// sandbox on its own branch, each command a step of the task's page, the checks Eve runs listed as checks, and a draft
// pull request at the end, which the factory counts too. A task the person stopped on its page takes no more steps.

type WorkStepRecord = CodeRunRecord["steps"][number]
type CodeCheckRecord = CodeRunRecord["checks"][number]
type DiffFileRecord = CodeRunRecord["files"][number]
type DiffLineRecord = DiffFileRecord["lines"][number]

export const sandboxName = (runId: string) => `eve-code-${runId}`

type Ctx = Parameters<typeof workspaceToolCaller>[0] &
  Parameters<typeof moduleOn>[0]

/**
 * The caller a coding tool works for: a sandbox and Eve's GitHub App are set up on the server, the workspace turned the
 * Coding module on (H2) and has the tool on. Null leaves the tool out.
 */
export async function codeCaller(
  ctx: Ctx,
  tool: string
): Promise<TenantCaller | null> {
  if (!codeSandboxKind() || !githubAppConfigured()) return null
  if (!(await moduleOn(ctx, "code"))) return null
  return workspaceToolCaller(ctx, tool)
}

/** A failure the model can tell the person, in words. */
export function codeFailure(error: unknown) {
  const known =
    error instanceof CodeSandboxError || error instanceof GitHubError
  if (!known) console.error("[code]", error)
  return {
    ok: false as const,
    error: known ? (error as Error).message : "The sandbox could not do that.",
  }
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .slice(0, 40)
    .replace(/-+$/, "") || "task"

async function tokenFor(caller: TenantCaller, repo: string): Promise<string> {
  const installation = await workspaceInstallation(caller.tenantId)
  if (!installation)
    throw new CodeSandboxError(
      "Eve's GitHub App is not installed for this workspace: an owner or admin installs it from Channels."
    )
  return repoToken(installation, repo)
}

/** Starts a coding task: the run on its page, the sandbox with the repository on a new branch. */
export async function startCodeRun(
  caller: TenantCaller,
  sessionId: string | null,
  input: {
    repo: string
    title: string
    task: string
    context?: string
    investigationId?: string
  }
): Promise<{ run: CodeRunRecord; sandbox: CodeSandbox }> {
  const db = getDb()
  const repos = await listFactoryRepos(db, caller.tenantId)
  const repo = repos.find(
    (item) => item.name.toLowerCase() === input.repo.trim().toLowerCase()
  )
  if (!repo || repo.state === "failed")
    throw new CodeSandboxError(
      `${input.repo} is not one of this workspace's repositories: an owner or admin adds it on the Factory page.`
    )
  const token = await tokenFor(caller, repo.name)
  const task = input.context ? `${input.task}\n\n${input.context}` : input.task
  const branch = `eve/${slug(input.title)}-${Math.random().toString(36).slice(2, 7)}`
  const id = await recordCodeRun(db, caller.tenantId, {
    startedBy: caller.userId,
    sessionId,
    title: input.title,
    task,
    repo: repo.name,
    branch,
    model: "Eve",
    status: "running",
    steps: [{ title: `Clone ${repo.name}`, status: "running" }],
    investigationId: input.investigationId ?? null,
  })
  return { ...(await cloneInto(caller, id, token)) }
}

/**
 * What an investigation found (C-4), as the coding task's context: the question, the conclusion and the evidence that
 * supports it. Null when the workspace has no such investigation, or it has not concluded yet: a fix starts from a cause.
 */
export async function investigationContext(
  caller: TenantCaller,
  id: string
): Promise<string | null> {
  const found = await getInvestigation(getDb(), caller.tenantId, String(id))
  if (!found || found.status !== "done" || !found.conclusion) return null
  const supports = found.evidence.filter((item) => item.state === "supports")
  return [
    `From the investigation "${found.question}" (/investigate/${found.id}):`,
    `Conclusion (${found.conclusion.confidence} confidence): ${found.conclusion.text}`,
    `Next: ${found.conclusion.next}`,
    ...(supports.length
      ? ["Evidence:", ...supports.map((item) => `- ${item.source}: ${item.finding}`)]
      : []),
  ].join("\n")
}

/** Clones the task's repository into a new sandbox on its branch: at the start, and when it runs again. */
async function cloneInto(
  caller: TenantCaller,
  id: string,
  token: string
): Promise<{ run: CodeRunRecord; sandbox: CodeSandbox }> {
  const db = getDb()
  const run = (await getCodeRun(db, caller.tenantId, id))!
  try {
    const sandbox = await createCodeSandbox(sandboxName(id), {
      repo: run.repo,
      branch: run.branch,
      token,
    })
    const steps: WorkStepRecord[] = [
      { title: `Clone ${run.repo}`, detail: run.branch, status: "done" },
    ]
    await updateCodeRun(db, caller.tenantId, id, { steps })
    return { run: { ...run, steps }, sandbox }
  } catch (error) {
    await updateCodeRun(db, caller.tenantId, id, {
      status: "failed",
      failure:
        error instanceof Error ? error.message : "The sandbox did not start.",
      steps: [{ title: `Clone ${run.repo}`, status: "error" }],
    })
    throw error
  }
}

/** Starts a task the person ran again from its page, from the start, on the same branch. */
export async function restartCodeRun(
  caller: TenantCaller,
  run: CodeRunRecord
): Promise<{ run: CodeRunRecord; sandbox: CodeSandbox }> {
  const token = await tokenFor(caller, run.repo)
  return cloneInto(caller, run.id, token)
}

/** The task and its sandbox, while it runs; an error the model can read when it is not this workspace's or is over. */
export async function workingRun(
  caller: TenantCaller,
  id: string
): Promise<{ run: CodeRunRecord; sandbox: CodeSandbox }> {
  const run = await getCodeRun(getDb(), caller.tenantId, String(id))
  if (!run) throw new CodeSandboxError("There is no coding task with that id.")
  if (run.status !== "running")
    throw new CodeSandboxError(
      run.failureCode === "stopped"
        ? "A person stopped this task on its page: take no more steps on it."
        : "This task is over."
    )
  return { run, sandbox: await openCodeSandbox(sandboxName(run.id)) }
}

/** Adds a step to the task's page. */
export async function addStep(
  caller: TenantCaller,
  run: CodeRunRecord,
  step: WorkStepRecord
): Promise<CodeRunRecord> {
  const steps = [...run.steps, step]
  await updateCodeRun(getDb(), caller.tenantId, run.id, { steps })
  return { ...run, steps }
}

/** Records a check Eve ran, replacing one of the same name. */
export async function recordCheck(
  caller: TenantCaller,
  run: CodeRunRecord,
  check: CodeCheckRecord
): Promise<void> {
  const checks = [
    ...run.checks.filter((item) => item.name !== check.name),
    check,
  ]
  await updateCodeRun(getDb(), caller.tenantId, run.id, { checks })
}

const LINES_PER_FILE = 400

/** The files of a unified diff (`git diff`), as the task's page draws them; long files keep their first lines. */
export function parseDiff(diff: string): DiffFileRecord[] {
  const files: DiffFileRecord[] = []
  let file: DiffFileRecord | null = null
  let oldLine = 0
  let newLine = 0
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      const path = /^diff --git a\/(.+?) b\/(.+)$/.exec(line)?.[2] ?? line
      file = { path, added: 0, removed: 0, lines: [] }
      files.push(file)
      continue
    }
    if (!file) continue
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
    if (hunk) {
      oldLine = Number(hunk[1])
      newLine = Number(hunk[2])
      continue
    }
    if (line.startsWith("+++") || line.startsWith("---")) continue
    let record: DiffLineRecord | null = null
    if (line.startsWith("+")) {
      file.added++
      record = { kind: "added", text: line.slice(1), new: newLine++ }
    } else if (line.startsWith("-")) {
      file.removed++
      record = { kind: "removed", text: line.slice(1), old: oldLine++ }
    } else if (line.startsWith(" ")) {
      record = {
        kind: "context",
        text: line.slice(1),
        old: oldLine++,
        new: newLine++,
      }
    }
    if (record && file.lines.length < LINES_PER_FILE) file.lines.push(record)
  }
  return files
}

/**
 * Commits what Eve changed, pushes the task's branch and opens a draft pull request: the task's page gets its files and
 * its pull request, and the factory counts it. The task is done; marking it ready is the person's, on the page.
 */
export async function openPullRequest(
  caller: TenantCaller,
  run: CodeRunRecord,
  sandbox: CodeSandbox,
  input: { title: string; body: string }
): Promise<{
  number: number
  url: string | null
  files: number
  added: number
  removed: number
}> {
  const token = await tokenFor(caller, run.repo)
  const repoInfo = await github<{ default_branch: string }>(
    token,
    "GET",
    `/repos/${run.repo}`
  )
  const base = repoInfo.default_branch
  const committed = await sandbox.run(
    `git add -A && (git diff --cached --quiet || git commit --quiet -m ${JSON.stringify(input.title)})`
  )
  if (committed.exitCode !== 0)
    throw new CodeSandboxError(`The commit failed: ${committed.stderr.trim()}`)
  const diff = await sandbox.run(`git diff --no-color origin/${base}...HEAD`)
  const files = parseDiff(diff.stdout)
  if (!files.length)
    throw new CodeSandboxError(
      "Nothing changed in the repository yet: there is nothing to open a pull request for."
    )
  const pushed = await sandbox.run(
    `git push --quiet ${JSON.stringify(cloneUrl(run.repo, token))} HEAD:refs/heads/${run.branch}`,
    120_000
  )
  if (pushed.exitCode !== 0)
    throw new CodeSandboxError(
      `The branch could not be pushed: ${pushed.stderr.replaceAll(token, "***").trim()}`
    )
  const pull = await github<{ number: number; html_url?: string }>(
    token,
    "POST",
    `/repos/${run.repo}/pulls`,
    {
      title: input.title,
      head: run.branch,
      base,
      body: input.body,
      draft: true,
    }
  )
  const db = getDb()
  await updateCodeRun(db, caller.tenantId, run.id, {
    files,
    pullRequest: { number: pull.number, title: input.title, state: "draft" },
    steps: [
      ...run.steps,
      { title: `Opened #${pull.number} as a draft`, status: "done" },
    ],
    status: "done",
  })
  await recordFactoryPullRequest(db, caller.tenantId, {
    repo: run.repo,
    number: pull.number,
    title: input.title,
    state: "draft",
  })
  // E15: while a repository is being onboarded, Eve's first pull request there is its setup; merging it makes the
  // repository active (the GitHub channel watches for it).
  const repo = await getFactoryRepo(db, caller.tenantId, run.repo)
  if (repo?.state === "onboarding" && !repo.setupPullRequest)
    await recordRepoSetup(db, caller.tenantId, repo.name, {
      state: "onboarding",
      setupPullRequest: pull.number,
    })
  return {
    number: pull.number,
    url: pull.html_url ?? null,
    files: files.length,
    added: files.reduce((sum, file) => sum + file.added, 0),
    removed: files.reduce((sum, file) => sum + file.removed, 0),
  }
}
