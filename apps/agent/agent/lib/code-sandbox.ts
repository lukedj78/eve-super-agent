import { spawn } from "node:child_process"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, normalize } from "node:path"

// Where Eve works on a repository (E4): one sandbox per coding task, named after it, with the repository cloned at its
// root. EVE_CODE_SANDBOX chooses it: "vercel" is a Vercel Sandbox (a microVM; it costs by the minute, with the
// project's keys VERCEL_TEAM_ID, VERCEL_PROJECT_ID and VERCEL_TOKEN, or the deployment's own OIDC token); "local" is a
// folder on the agent's machine, for development and the tests only, since nothing isolates it. Unset, the Coding
// module offers no tool. Commands never see the agent's own settings: they get a path, a home and nothing else.

export type CodeSandboxKind = "vercel" | "local"

export type CommandResult = { exitCode: number; stdout: string; stderr: string }

export type CodeSandbox = {
  /** Runs one shell command at the repository's root. */
  run(command: string, timeoutMs?: number): Promise<CommandResult>
  /** A file of the repository as text, or null when it is not there. */
  read(path: string): Promise<string | null>
  /** Writes a file of the repository, making its folders. */
  write(path: string, content: string): Promise<void>
}

export class CodeSandboxError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CodeSandboxError"
  }
}

export function codeSandboxKind(env = process.env): CodeSandboxKind | null {
  const kind = env.EVE_CODE_SANDBOX?.trim().toLowerCase()
  return kind === "vercel" || kind === "local" ? kind : null
}

/** The address to clone a repository from: GitHub, or EVE_CODE_GIT_BASE (a folder of bare repositories in the tests). */
export function cloneUrl(repo: string, token?: string): string {
  const base = process.env.EVE_CODE_GIT_BASE?.trim()
  if (base) return `${base.replace(/\/$/, "")}/${repo}.git`
  return token
    ? `https://x-access-token:${token}@github.com/${repo}.git`
    : `https://github.com/${repo}.git`
}

/** A path inside the repository, or an error: no absolute path, no way out with `..`. */
export function repoPath(path: string): string {
  const clean = normalize(String(path).replace(/\\/g, "/")).replace(/^\.\//, "")
  if (
    !clean ||
    clean.startsWith("/") ||
    clean.startsWith("..") ||
    /^[a-z]:/i.test(clean)
  )
    throw new CodeSandboxError(`${path} is not a path inside the repository.`)
  return clean
}

const OUTPUT_MAX = 12_000
const tail = (text: string) =>
  text.length > OUTPUT_MAX ? `…${text.slice(-OUTPUT_MAX)}` : text

const GIT_IDENTITY = {
  GIT_AUTHOR_NAME: "Eve",
  GIT_AUTHOR_EMAIL: "eve@users.noreply.github.com",
  GIT_COMMITTER_NAME: "Eve",
  GIT_COMMITTER_EMAIL: "eve@users.noreply.github.com",
  GIT_TERMINAL_PROMPT: "0",
}

// The local sandbox: a folder per task under EVE_CODE_SANDBOX_DIR (the system's temporary folder otherwise).

const localRoot = (name: string) =>
  join(
    process.env.EVE_CODE_SANDBOX_DIR?.trim() || join(tmpdir(), "eve-code"),
    name.replace(/[^\w.-]/g, "-")
  )

function localRun(
  cwd: string,
  home: string,
  command: string,
  timeoutMs: number
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const child = spawn("bash", ["-c", command], {
      cwd,
      env: {
        PATH: process.env.PATH ?? "/usr/bin:/bin",
        HOME: home,
        LANG: "C.UTF-8",
        ...GIT_IDENTITY,
      },
      timeout: timeoutMs,
    })
    let stdout = ""
    let stderr = ""
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()))
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()))
    child.on("close", (code, signal) =>
      resolve({
        exitCode: code ?? (signal ? 124 : 1),
        stdout: tail(stdout),
        stderr: tail(
          signal ? `${stderr}\nStopped after ${timeoutMs / 1000}s.` : stderr
        ),
      })
    )
    child.on("error", (error) =>
      resolve({ exitCode: 127, stdout: "", stderr: error.message })
    )
  })
}

async function localSandbox(
  name: string,
  clone?: { url: string; branch: string }
): Promise<CodeSandbox> {
  const root = localRoot(name)
  const repo = join(root, "repo")
  if (clone) {
    await rm(root, { recursive: true, force: true })
    await mkdir(join(root, "home"), { recursive: true })
    const cloned = await localRun(
      root,
      join(root, "home"),
      `git clone --quiet ${JSON.stringify(clone.url)} repo && cd repo && git checkout --quiet -b ${JSON.stringify(clone.branch)}`,
      120_000
    )
    if (cloned.exitCode !== 0)
      throw new CodeSandboxError(
        `The repository could not be cloned: ${cloned.stderr.trim()}`
      )
  }
  return {
    run: (command, timeoutMs = 300_000) =>
      localRun(repo, join(root, "home"), command, timeoutMs),
    async read(path) {
      const file = join(repo, repoPath(path))
      try {
        return await readFile(file, "utf8")
      } catch {
        return null
      }
    },
    async write(path, content) {
      const file = join(repo, repoPath(path))
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, content)
    },
  }
}

// The Vercel Sandbox, named after the task so the next step (or a restarted agent) finds it again.

function vercelCredentials() {
  const { VERCEL_TEAM_ID, VERCEL_PROJECT_ID, VERCEL_TOKEN } = process.env
  return VERCEL_TEAM_ID && VERCEL_PROJECT_ID && VERCEL_TOKEN
    ? {
        teamId: VERCEL_TEAM_ID,
        projectId: VERCEL_PROJECT_ID,
        token: VERCEL_TOKEN,
      }
    : {}
}

async function vercelSandbox(
  name: string,
  clone?: { url: string; branch: string; token: string; repo: string }
): Promise<CodeSandbox> {
  const { Sandbox } = await import("@vercel/sandbox")
  const sandbox = clone
    ? await Sandbox.create({
        name,
        source: {
          type: "git",
          url: `https://github.com/${clone.repo}.git`,
          username: "x-access-token",
          password: clone.token,
          depth: 50,
        },
        timeout: 45 * 60_000,
        ...vercelCredentials(),
      })
    : await Sandbox.get({ name, ...vercelCredentials() })
  const run = async (command: string, timeoutMs = 300_000) => {
    const done = await sandbox.runCommand({
      cmd: "bash",
      args: ["-c", command],
      env: GIT_IDENTITY,
      signal: AbortSignal.timeout(timeoutMs),
    })
    return {
      exitCode: done.exitCode,
      stdout: tail(await done.stdout()),
      stderr: tail(await done.stderr()),
    }
  }
  if (clone) {
    const branch = await run(
      `git checkout --quiet -b ${JSON.stringify(clone.branch)}`
    )
    if (branch.exitCode !== 0)
      throw new CodeSandboxError(
        `The branch could not be made: ${branch.stderr.trim()}`
      )
  }
  return {
    run,
    async read(path) {
      const bytes = await sandbox.readFileToBuffer({ path: repoPath(path) })
      return bytes ? bytes.toString("utf8") : null
    },
    async write(path, content) {
      await sandbox.writeFiles([
        { path: repoPath(path), content: Buffer.from(content) },
      ])
    },
  }
}

/** A new sandbox for a task, with the repository cloned and the task's branch made. */
export async function createCodeSandbox(
  name: string,
  input: { repo: string; branch: string; token: string }
): Promise<CodeSandbox> {
  const kind = codeSandboxKind()
  if (!kind) throw new CodeSandboxError("No sandbox is set up for code.")
  return kind === "vercel"
    ? vercelSandbox(name, { ...input, url: cloneUrl(input.repo) })
    : localSandbox(name, {
        url: cloneUrl(input.repo, input.token),
        branch: input.branch,
      })
}

/** The task's sandbox again, as it was left. */
export async function openCodeSandbox(name: string): Promise<CodeSandbox> {
  const kind = codeSandboxKind()
  if (!kind) throw new CodeSandboxError("No sandbox is set up for code.")
  return kind === "vercel" ? vercelSandbox(name) : localSandbox(name)
}

/** Stops the task's sandbox, when a person stopped the task; nothing when it is already gone. */
export async function stopCodeSandbox(name: string): Promise<void> {
  if (codeSandboxKind() !== "vercel") return
  try {
    const { Sandbox } = await import("@vercel/sandbox")
    const sandbox = await Sandbox.get({ name, ...vercelCredentials() })
    await sandbox.stop()
  } catch {
    // Already stopped or gone: nothing runs.
  }
}
