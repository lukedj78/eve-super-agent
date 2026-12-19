import { execFileSync } from "node:child_process"
import { generateKeyPairSync } from "node:crypto"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  getCodeRun,
  listFactoryPullRequests,
  markCodeRunReady,
  onboardRepo,
  restartCodeRun,
  saveWorkspaceChannel,
  schema,
  setModule,
  stopCodeRun,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// Coding tasks (E4), end to end: the real agent with a scripted mock model works on a repository in the local stand-in
// for the sandbox (a folder with git), with a bare repository in place of GitHub's and a stand-in for GitHub's API. A
// task starts once the person approves, each command and check lands on its page, the pull request opens as a draft
// on the task's branch, and what the person does on the page (stop, ready, run again) reaches the sandbox and GitHub.

const INSTALLATION = 4242
const work = mkdtempSync(join(tmpdir(), "eve-code-e2e-"))
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, {
    cwd,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.test",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.test",
    },
  }).toString()

/** acme/web: a bare repository with one commit on main, a greeting and its test. */
function repository() {
  const bare = join(work, "git", "acme", "web.git")
  mkdirSync(bare, { recursive: true })
  git(bare, "init", "--quiet", "--bare", "--initial-branch=main")
  const seed = join(work, "seed")
  mkdirSync(seed)
  git(seed, "init", "--quiet", "--initial-branch=main")
  writeFileSync(join(seed, "greet.js"), 'module.exports = () => "Hello"\n')
  writeFileSync(
    join(seed, "test.js"),
    'if (require("./greet.js")() !== "Hello, world") { console.error("greet is wrong"); process.exit(1) }\nconsole.log("1 passed")\n'
  )
  git(seed, "add", "-A")
  git(seed, "commit", "--quiet", "-m", "First")
  git(seed, "push", "--quiet", bare, "main")
  return bare
}

/** GitHub's API, as far as a coding task uses it. */
function fakeGitHub() {
  const calls: { method: string; path: string; body: unknown }[] = []
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      const path = request.url ?? ""
      const method = request.method ?? "GET"
      calls.push({ method, path, body: raw ? JSON.parse(raw) : null })
      let answer: unknown = {}
      if (/access_tokens$/.test(path))
        answer = {
          token: "ghs_code_test",
          expires_at: new Date(Date.now() + 3_600_000).toISOString(),
        }
      else if (path === "/gh/repos/acme/web")
        answer = { default_branch: "main" }
      else if (path === "/gh/repos/acme/web/pulls" && method === "POST")
        answer = { number: 7, html_url: "https://github.com/acme/web/pull/7" }
      else if (path === "/gh/repos/acme/web/pulls/7")
        answer = { number: 7, node_id: "PR_node_7", draft: true }
      else if (path === "/gh/graphql")
        answer = {
          data: {
            markPullRequestReadyForReview: { pullRequest: { isDraft: false } },
          },
        }
      response.setHeader("content-type", "application/json")
      response.end(JSON.stringify(answer))
    })
  })
  return {
    calls,
    async start() {
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve)
      )
      return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    },
    stop: () => new Promise((resolve) => server.close(resolve)),
  }
}

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let github: ReturnType<typeof fakeGitHub>
let bare: string
let alice: Person
let alpha: string

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

type Session = Awaited<ReturnType<Client["sessions"]["create"]>>["session"]
type Result = {
  reply?: string | undefined
  interactions: readonly { interactionId: string }[]
}

/** Approves whatever the turn asks, as the person would; the turn's last result. */
async function approved(session: Session, result: Result): Promise<Result> {
  let current = result
  while (current.interactions.length)
    current = await (
      await session.respond(
        current.interactions.map((request) => ({
          interactionId: request.interactionId,
          optionId: "approve",
        }))
      )
    ).result()
  return current
}

const client = () =>
  new Client({ baseUrl: agent.base, headers: { cookie: alice.cookie } })

async function runs() {
  return database.db
    .select()
    .from(schema.codeRun)
    .where(eq(schema.codeRun.organizationId, alpha))
}

async function startTask(title: string) {
  const { session, delivery } = await client().sessions.create({
    message: call("code_start", {
      repo: "acme/web",
      title,
      task: "Make greet say Hello, world",
    }),
  })
  const asked = await delivery.result()
  expect(asked.interactions).toHaveLength(1)
  await approved(session, asked)
  const run = (await runs()).find((item) => item.title === title)!
  return { session, run }
}

const send = async (session: Session, name: string, input: unknown) =>
  approved(session, await (await session.send(call(name, input))).result())

beforeAll(async () => {
  bare = repository()
  github = fakeGitHub()
  const githubBase = await github.start()
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  // H7: Alpha's GitHub App on the acme account; E15: acme/web is one of its repositories.
  await saveWorkspaceChannel(
    database.db,
    SECRET,
    alpha,
    alice.userId,
    "github",
    {
      account: "acme",
      externalId: String(INSTALLATION),
      secret: { installation: String(INSTALLATION) },
    }
  )
  await onboardRepo(database.db, alpha, "acme/web")
  agent = await startAgent({
    name: "code-eval",
    fixture: new URL("./context-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: {
      EVE_CODE_SANDBOX: "local",
      EVE_CODE_SANDBOX_DIR: join(work, "sandboxes"),
      EVE_CODE_GIT_BASE: `file://${join(work, "git")}`,
      GITHUB_APP_ID: "12345",
      GITHUB_APP_SLUG: "eve",
      GITHUB_APP_PRIVATE_KEY: privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString(),
      GITHUB_API_BASE_URL: `${githubBase}/gh`,
    },
  })
}, 180_000)

afterAll(async () => {
  if (process.env.SHOW_AGENT_LOG) console.log(agent?.log())
  await agent?.stop()
  await database?.stop()
  await github?.stop()
  rmSync(work, { recursive: true, force: true })
})

describe("coding tasks (E4)", () => {
  it("are not offered while the workspace has the Coding module off", async () => {
    const { delivery } = await client().sessions.create({ message: "TOOLS" })
    const { reply } = await delivery.result()
    expect(reply).not.toContain("code_start")
    await setModule(database.db, alpha, alice.userId, "code", true)
    const again = await client().sessions.create({ message: "TOOLS" })
    const offered = (await again.delivery.result()).reply
    for (const tool of [
      "code_start",
      "code_shell",
      "code_read_file",
      "code_write_file",
      "code_check",
      "code_open_pr",
    ])
      expect(offered).toContain(tool)
  }, 60_000)

  it("work on a branch of their own, check the change and open a draft pull request", async () => {
    const { session, run } = await startTask("Greet the world")
    expect(run).toMatchObject({
      repo: "acme/web",
      status: "running",
      task: "Make greet say Hello, world",
      startedBy: alice.userId,
    })
    expect(run.branch).toMatch(/^eve\/greet-the-world-\w+$/)

    // Reading and running commands goes on without asking; each is a step of the task's page.
    const listed = await send(session, "code_shell", {
      id: run.id,
      step: "Look around",
      command: "ls && git branch --show-current",
    })
    expect(listed.reply).toContain("greet.js")
    expect(listed.reply).toContain(run.branch)
    expect(listed.reply).toContain("command-output")
    const read = await send(session, "code_read_file", {
      id: run.id,
      path: "greet.js",
    })
    expect(read.reply).toContain("Hello")
    // A path outside the repository is refused.
    const outside = await send(session, "code_read_file", {
      id: run.id,
      path: "../../../etc/passwd",
    })
    expect(outside.reply).toContain("not a path inside the repository")
    // The commands see none of the agent's settings.
    const env = await send(session, "code_shell", {
      id: run.id,
      step: "Environment",
      command: "env",
    })
    expect(env.reply).not.toContain("DATABASE_URL")
    expect(env.reply).not.toContain("GITHUB_APP_PRIVATE_KEY")

    const failing = await send(session, "code_check", {
      id: run.id,
      name: "Unit tests",
      command: "node test.js",
    })
    expect(failing.reply).toContain("Failed (exit code 1)")
    await send(session, "code_write_file", {
      id: run.id,
      path: "greet.js",
      content: 'module.exports = () => "Hello, world"\n',
    })
    const passing = await send(session, "code_check", {
      id: run.id,
      name: "Unit tests",
      command: "node test.js",
    })
    expect(passing.reply).toContain("Passed (exit code 0)")

    // Opening the pull request asks first, under the rule for pull requests.
    const ask = await (
      await session.send(
        call("code_open_pr", {
          id: run.id,
          title: "Greet the world",
          body: "greet says Hello, world; the unit tests pass.",
        })
      )
    ).result()
    expect(ask.interactions).toHaveLength(1)
    await approved(session, ask)

    const done = (await getCodeRun(database.db, alpha, run.id))!
    expect(done.status).toBe("done")
    expect(done.pullRequest).toEqual({
      number: 7,
      title: "Greet the world",
      state: "draft",
    })
    expect(done.checks).toEqual([
      { name: "Unit tests", detail: "1 passed", state: "passed" },
    ])
    expect(done.files).toHaveLength(1)
    expect(done.files[0]).toMatchObject({
      path: "greet.js",
      added: 1,
      removed: 1,
    })
    expect(done.steps.map((step) => step.title)).toEqual([
      "Clone acme/web",
      "Look around",
      "Environment",
      "Check: Unit tests",
      "Edit greet.js",
      "Check: Unit tests",
      "Opened #7 as a draft",
    ])
    // The branch is on the repository, with Eve's commit; main is as it was.
    expect(git(bare, "log", "--format=%s %an", run.branch)).toMatch(
      /^Greet the world Eve\n/
    )
    expect(git(bare, "log", "--format=%s", "main").trim()).toBe("First")
    const opened = github.calls.find(
      (item) => item.path === "/gh/repos/acme/web/pulls"
    )
    expect(opened?.body).toMatchObject({
      head: run.branch,
      base: "main",
      draft: true,
    })
    // The factory counts it.
    expect(await listFactoryPullRequests(database.db, alpha)).toMatchObject([
      { repo: "acme/web", number: 7, state: "draft" },
    ])

    // Marked ready on its page, it leaves draft on GitHub.
    expect(
      await markCodeRunReady(
        database.db,
        alpha,
        { userId: alice.userId, manager: false },
        run.id
      )
    ).toBe(true)
    const asked = await fetch(`${agent.base}/eve/v1/code-work/${run.id}`, {
      method: "POST",
    })
    expect(await asked.json()).toEqual({ ok: true, restarted: false })
    const ready = github.calls.find((item) => item.path === "/gh/graphql")
    expect(JSON.stringify(ready?.body)).toContain(
      "markPullRequestReadyForReview"
    )
    expect(JSON.stringify(ready?.body)).toContain("PR_node_7")
  }, 120_000)

  it("only on the workspace's own repositories", async () => {
    const { session, delivery } = await client().sessions.create({
      message: call("code_start", {
        repo: "someone/else",
        title: "Change it",
        task: "Change something",
      }),
    })
    const result = await approved(session, await delivery.result())
    expect(result.reply).toContain("not one of this workspace's repositories")
  }, 60_000)

  it("take no more steps once the person stops them, and start again from the start when run again", async () => {
    const { session, run } = await startTask("Stop me")
    expect(
      await stopCodeRun(
        database.db,
        alpha,
        { userId: alice.userId, manager: false },
        run.id
      )
    ).toBe(true)
    const refused = await send(session, "code_shell", {
      id: run.id,
      step: "Keep going",
      command: "touch after-stop",
    })
    expect(refused.reply).toContain("A person stopped this task")

    // Run again from its page: the agent takes it up once, in a session of its own as Alice.
    expect(
      await restartCodeRun(
        database.db,
        alpha,
        { userId: alice.userId, manager: false },
        run.id
      )
    ).toBe(true)
    const first = await fetch(`${agent.base}/eve/v1/code-work/${run.id}`, {
      method: "POST",
    })
    expect(await first.json()).toEqual({ ok: true, restarted: true })
    const second = await fetch(`${agent.base}/eve/v1/code-work/${run.id}`, {
      method: "POST",
    })
    expect(await second.json()).toEqual({ ok: true, restarted: false })
    const waiting = (await getCodeRun(database.db, alpha, run.id))!
    expect(waiting.restartRequestedAt).toBeNull()
    expect(waiting.status).toBe("running")

    // code_start with its id clones the repository again on the same branch.
    const { session: again, delivery } = await client().sessions.create({
      message: call("code_start", { id: run.id }),
    })
    const restarted = await approved(again, await delivery.result())
    expect(restarted.reply).toContain(run.branch)
    const fresh = await send(again, "code_shell", {
      id: run.id,
      step: "Where am I",
      command: "git branch --show-current && ls",
    })
    expect(fresh.reply).toContain(run.branch)
    expect(fresh.reply).not.toContain("after-stop")
  }, 120_000)
})
