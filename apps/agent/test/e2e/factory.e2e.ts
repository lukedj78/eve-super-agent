import { execFileSync } from "node:child_process"
import { createHmac, generateKeyPairSync } from "node:crypto"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  answerFactoryRun,
  getFactoryRepo,
  getFactoryRun,
  listFactoryPullRequests,
  listFactoryThreads,
  onboardRepo,
  recordFactoryPullRequest,
  recordRepoSetup,
  replyInFactoryThread,
  restartFactoryStation,
  saveWorkspaceChannel,
  schema,
  setModule,
  stopFactoryRun,
} from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// The software factory, end to end (E16, E15, E5): the real agent with a scripted mock model, its GitHub and Slack
// channels fed signed webhooks, stand-ins for GitHub's and Slack's APIs that keep every call, and the local stand-in for
// the code sandbox. A conversation lands on the board with Eve's answer, and a reply written on the board goes out to
// GitHub or Slack once; an onboarded repository gets its setup session and turns active when its setup pull request is
// merged; an issue labelled "eve" starts a run whose stations move as Eve reports them, and a person's answer or
// restart on the run's page takes it up again once.

const INSTALLATION = 4343
const GITHUB_SECRET = "factory-eval-github-secret"
const SIGNING = "factory-eval-slack-signing"
const TEAM = "T0ACME"
const EVE = "U0EVE"
const ALICE_SLACK = "U0ALICE"
const CHANNEL = "C0SUPPORT"
const ALICE_GH = { login: "alice-gh", id: 1, type: "User" }
const REPOSITORY = {
  id: 1,
  name: "web",
  full_name: "acme/web",
  owner: { login: "acme", id: 9, type: "Organization" },
  private: true,
  default_branch: "main",
}

type Call = { method: string; path: string; body: Record<string, unknown> }

/** GitHub's REST API and Slack's Web API on one port: answers what Eve asks, keeps every call. */
function fakeServices() {
  const calls: Call[] = []
  let comment = 500
  let ts = 1_800_000_000
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      const path = (request.url ?? "").split("?")[0]!
      const method = request.method ?? "GET"
      let body: Record<string, unknown>
      try {
        body = raw.startsWith("{")
          ? JSON.parse(raw)
          : Object.fromEntries(new URLSearchParams(raw))
      } catch {
        body = { raw }
      }
      calls.push({ method, path, body })
      let answer: unknown = {}
      if (path.startsWith("/slack/")) {
        const name = path.replace("/slack/", "")
        const answers: Record<string, unknown> = {
          "auth.test": { user_id: EVE, bot_id: "B0EVE", team_id: TEAM },
          "users.info": {
            user: {
              id: ALICE_SLACK,
              profile: { email: "alice@alpha.test", real_name: "Alice" },
            },
          },
          "chat.postMessage": { ts: `${ts++}.000100`, channel: body.channel },
          "conversations.replies": { messages: [] },
          "conversations.info": {
            channel: { id: body.channel, name: "support", is_channel: true },
          },
        }
        answer = { ok: true, ...(answers[name] as object) }
      } else if (/access_tokens$/.test(path))
        answer = {
          token: "ghs_factory_test",
          expires_at: new Date(Date.now() + 3_600_000).toISOString(),
        }
      else if (/\/comments$/.test(path) && method === "POST")
        answer = { id: ++comment, html_url: `https://github.com/c${comment}` }
      else if (path === "/gh/repos/acme/web")
        answer = { id: 1, default_branch: "main", private: true }
      else if (path === "/gh/repos/acme/web/pulls" && method === "POST")
        answer = { number: 31, html_url: "https://github.com/acme/web/pull/31" }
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

const work = mkdtempSync(join(tmpdir(), "eve-factory-e2e-"))

/** acme/web: a bare repository with one commit on main. */
function repository() {
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.test",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.test",
  }
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env })
  const bare = join(work, "git", "acme", "web.git")
  mkdirSync(bare, { recursive: true })
  git(bare, "init", "--quiet", "--bare", "--initial-branch=main")
  const seed = join(work, "seed")
  mkdirSync(seed)
  git(seed, "init", "--quiet", "--initial-branch=main")
  writeFileSync(join(seed, "README.md"), "# web\n\nRun `node test.js`.\n")
  writeFileSync(join(seed, "test.js"), 'console.log("1 passed")\n')
  git(seed, "add", "-A")
  git(seed, "commit", "--quiet", "-m", "First")
  git(seed, "push", "--quiet", bare, "main")
}

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let services: ReturnType<typeof fakeServices>
let alice: Person
let alpha: string
let deliveries = 0
let events = 0

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

const client = () =>
  new Client({ baseUrl: agent.base, headers: { cookie: alice.cookie } })

type Session = Awaited<ReturnType<Client["sessions"]["create"]>>["session"]
type Result = {
  reply?: string | undefined
  interactions: readonly { interactionId: string }[]
}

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

/** One tool call in a new web session, as Alice, approved as she would. */
async function asAlice(name: string, input: unknown) {
  const { session, delivery } = await client().sessions.create({
    message: call(name, input),
  })
  return approved(session, await delivery.result())
}

/** A GitHub webhook, signed as GitHub signs it. */
async function fromGitHub(event: string, payload: Record<string, unknown>) {
  deliveries += 1
  const body = JSON.stringify({
    ...payload,
    repository: REPOSITORY,
    installation: { id: INSTALLATION },
  })
  const response = await fetch(`${agent.base}/eve/v1/github`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-github-event": event,
      "x-github-delivery": `factory-${deliveries}`,
      "x-hub-signature-256": `sha256=${createHmac("sha256", GITHUB_SECRET).update(body).digest("hex")}`,
    },
    body,
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
}

/** A mention of Eve by Alice in the support channel, as its own thread; returns the thread's ts. */
async function slackMention(text: string) {
  events += 1
  const ts = `1700001${String(events).padStart(3, "0")}.000100`
  const body = JSON.stringify({
    token: "unused",
    team_id: TEAM,
    api_app_id: "A0EVE",
    type: "event_callback",
    event_id: `EvF${events}`,
    event_time: Math.floor(Date.now() / 1000),
    authorizations: [{ team_id: TEAM, user_id: EVE, is_bot: true }],
    event: {
      type: "app_mention",
      user: ALICE_SLACK,
      team: TEAM,
      text: `<@${EVE}> ${text}`,
      ts,
      channel: CHANNEL,
      event_ts: ts,
    },
  })
  const at = String(Math.floor(Date.now() / 1000))
  const response = await fetch(`${agent.base}/eve/v1/slack`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-slack-request-timestamp": at,
      "x-slack-signature": `v0=${createHmac("sha256", SIGNING).update(`v0:${at}:${body}`).digest("hex")}`,
    },
    body,
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
  return ts
}

async function until<T>(
  what: string,
  read: () => Promise<T | null | undefined | false>,
  timeout = 30_000
): Promise<T> {
  const deadline = Date.now() + timeout
  for (;;) {
    const found = await read()
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(`${what} never came:\n${agent.log().slice(-3000)}`)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

const threadByRef = async (ref: string) =>
  (await listFactoryThreads(database.db, alpha)).find(
    (thread) => thread.ref === ref
  )

const ask = async (path: string) =>
  (await (
    await fetch(`${agent.base}/eve/v1/factory-work/${path}`, {
      method: "POST",
    })
  ).json()) as Record<string, unknown>

beforeAll(async () => {
  repository()
  services = fakeServices()
  const base = await services.start()
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  for (const [kind, account, externalId, secret] of [
    ["github", "acme", String(INSTALLATION), { installation: String(INSTALLATION) }],
    ["slack", "Acme", TEAM, { access: "xoxb-factory-test" }],
  ] as const)
    await saveWorkspaceChannel(database.db, SECRET, alpha, alice.userId, kind, {
      account,
      externalId,
      secret,
    })
  // G2: Alice connected her GitHub account, so a label she puts is hers.
  await database.db.insert(schema.integration).values({
    organizationId: alpha,
    userId: alice.userId,
    service: "github",
    account: "alice-gh",
    sealed: { nonce: "n", data: "d", tag: "t" },
  })
  agent = await startAgent({
    name: "factory-eval",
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
      GITHUB_WEBHOOK_SECRET: GITHUB_SECRET,
      GITHUB_API_BASE_URL: `${base}/gh`,
      SLACK_SIGNING_SECRET: SIGNING,
      SLACK_API_BASE_URL: `${base}/slack/`,
    },
  })
}, 180_000)

afterAll(async () => {
  if (process.env.SHOW_AGENT_LOG) console.log(agent?.log())
  await agent?.stop()
  await database?.stop()
  await services?.stop()
  rmSync(work, { recursive: true, force: true })
})

describe("the board (E16)", () => {
  it("keeps a GitHub conversation with Eve's answer, and sends a reply written on the board once", async () => {
    await fromGitHub("issue_comment", {
      action: "created",
      issue: { number: 41, title: "Refunds", user: ALICE_GH },
      comment: {
        id: 4101,
        body: "@eve How long do refunds take?",
        user: ALICE_GH,
        author_association: "MEMBER",
      },
      sender: ALICE_GH,
    })
    const thread = await until("the conversation with Eve's answer", async () => {
      const found = await threadByRef("github:acme/web#41")
      return found && found.messages.length >= 2 ? found : null
    })
    expect(thread).toMatchObject({
      source: "github",
      title: "How long do refunds take?",
      place: "acme/web#41",
      state: "answered",
      target: { kind: "github", repo: "acme/web", number: 41 },
    })
    expect(thread.messages[0]).toMatchObject({ author: "alice-gh" })
    expect(thread.messages[1]).toMatchObject({ author: "Eve", agent: true })
    expect(thread.firstReplyAt).not.toBeNull()

    // A reply on the board goes to the issue as a comment, under the person's name, and only once.
    expect(
      await replyInFactoryThread(
        database.db,
        alpha,
        { userId: alice.userId, name: "Alice" },
        thread.id,
        "Five working days, from the order."
      )
    ).toBe(true)
    expect(await ask(`threads/${thread.id}`)).toEqual({ ok: true, sent: 1 })
    expect(await ask(`threads/${thread.id}`)).toEqual({ ok: true, sent: 0 })
    const comments = services.calls.filter(
      (item) =>
        item.method === "POST" &&
        item.path === "/gh/repos/acme/web/issues/41/comments" &&
        String(item.body.body).includes("from Eve's board")
    )
    expect(comments).toHaveLength(1)
    expect(comments[0]!.body.body).toBe(
      "Five working days, from the order.\n\n— Alice, from Eve's board"
    )
    const sent = await threadByRef("github:acme/web#41")
    expect(sent!.messages.at(-1)).toMatchObject({ sent: true })
  }, 60_000)

  it("keeps a Slack conversation, and sends a reply written on the board in its thread", async () => {
    const ts = await slackMention("Is the refunds page live?")
    const ref = `slack:${TEAM}:${CHANNEL}:${ts}`
    const thread = await until("the Slack conversation", async () => {
      const found = await threadByRef(ref)
      return found && found.messages.length >= 2 ? found : null
    })
    expect(thread).toMatchObject({
      source: "slack",
      title: "Is the refunds page live?",
      place: "#support",
      state: "answered",
    })
    await replyInFactoryThread(
      database.db,
      alpha,
      { userId: alice.userId, name: "Alice" },
      thread.id,
      "Yes, since this morning."
    )
    expect(await ask(`threads/${thread.id}`)).toEqual({ ok: true, sent: 1 })
    const posted = services.calls.filter(
      (item) =>
        item.path === "/slack/chat.postMessage" &&
        String(item.body.text).includes("from Eve's board")
    )
    expect(posted).toHaveLength(1)
    expect(posted[0]!.body).toMatchObject({
      channel: CHANNEL,
      thread_ts: ts,
      text: "Yes, since this morning.\n\n— Alice, from Eve's board",
    })
  }, 60_000)
})

describe("repositories (E15)", () => {
  it("are not set up while the workspace has the Coding module off", async () => {
    await onboardRepo(database.db, alpha, "acme/web", new Date(), alice.userId)
    expect(await ask("setups")).toEqual({ ok: true, started: 0 })
    const repo = await getFactoryRepo(database.db, alpha, "acme/web")
    expect(repo?.setupStartedAt).toBeNull()
  }, 30_000)

  it("get Eve's setup session once, as the admin who onboarded them, and turn active when its pull request merges", async () => {
    await setModule(database.db, alpha, alice.userId, "code", true)
    expect(await ask("setups")).toEqual({ ok: true, started: 1 })
    expect(await ask("setups")).toEqual({ ok: true, started: 0 })
    const repo = await getFactoryRepo(database.db, alpha, "acme/web")
    expect(repo?.setupStartedAt).not.toBeNull()

    // The setup's coding task: its pull request is the repository's setup pull request.
    const started = await asAlice("code_start", {
      repo: "acme/web",
      title: "Set up Eve on acme/web",
      task: "Write AGENTS.md",
    })
    const id = /"ok":true,"id":"([\w-]+)"/.exec(started.reply ?? "")![1]!
    await asAlice("code_write_file", {
      id,
      path: "AGENTS.md",
      content: "Run `node test.js`.\n",
    })
    const opened = await asAlice("code_open_pr", {
      id,
      title: "Set up Eve on acme/web",
      body: "Adds AGENTS.md.",
    })
    expect(opened.reply).toContain('"number":31')
    expect(
      (await getFactoryRepo(database.db, alpha, "acme/web"))?.setupPullRequest
    ).toBe(31)

    // Merged on GitHub: the repository is active, and the factory counts the pull request merged.
    await fromGitHub("pull_request", {
      action: "closed",
      number: 31,
      pull_request: {
        number: 31,
        title: "Set up Eve on acme/web",
        merged: true,
        state: "closed",
        head: { sha: "a1", ref: "eve/set-up" },
        base: { sha: "b1", ref: "main" },
        user: { login: "eve[bot]", id: 2, type: "Bot" },
      },
      sender: ALICE_GH,
    })
    await until("the repository active", async () =>
      (await getFactoryRepo(database.db, alpha, "acme/web"))?.state ===
      "active"
        ? true
        : null
    )
    const pulls = await listFactoryPullRequests(database.db, alpha)
    expect(pulls.find((pull) => pull.number === 31)?.state).toBe("merged")
  }, 120_000)

  it("leave someone else's pull requests out of the factory's count", async () => {
    await recordFactoryPullRequest(database.db, alpha, {
      repo: "acme/web",
      number: 32,
      title: "Eve's change",
      state: "open",
    })
    for (const number of [32, 33])
      await fromGitHub("pull_request", {
        action: "closed",
        number,
        pull_request: {
          number,
          title: "A change",
          merged: false,
          state: "closed",
          head: { sha: "a2", ref: "change" },
          base: { sha: "b2", ref: "main" },
          user: ALICE_GH,
        },
        sender: ALICE_GH,
      })
    await until("the pull request closed", async () =>
      (await listFactoryPullRequests(database.db, alpha)).find(
        (pull) => pull.number === 32
      )?.state === "closed"
        ? true
        : null
    )
    const pulls = await listFactoryPullRequests(database.db, alpha)
    expect(pulls.find((pull) => pull.number === 33)).toBeUndefined()
  }, 60_000)

  it("whose setup pull request closes unmerged fail their setup", async () => {
    await onboardRepo(database.db, alpha, "acme/docs", new Date(), alice.userId)
    await recordRepoSetup(database.db, alpha, "acme/docs", {
      state: "onboarding",
      setupPullRequest: 5,
    })
    const docs = { ...REPOSITORY, id: 2, name: "docs", full_name: "acme/docs" }
    deliveries += 1
    const body = JSON.stringify({
      action: "closed",
      number: 5,
      pull_request: {
        number: 5,
        title: "Set up Eve on acme/docs",
        merged: false,
        state: "closed",
        head: { sha: "a3", ref: "eve/set-up" },
        base: { sha: "b3", ref: "main" },
        user: { login: "eve[bot]", id: 2, type: "Bot" },
      },
      sender: ALICE_GH,
      repository: docs,
      installation: { id: INSTALLATION },
    })
    await fetch(`${agent.base}/eve/v1/github`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-github-event": "pull_request",
        "x-github-delivery": `factory-${deliveries}`,
        "x-hub-signature-256": `sha256=${createHmac("sha256", GITHUB_SECRET).update(body).digest("hex")}`,
      },
      body,
    })
    await until("the setup failed", async () =>
      (await getFactoryRepo(database.db, alpha, "acme/docs"))?.state ===
      "failed"
        ? true
        : null
    )
  }, 60_000)
})

describe("runs (E5)", () => {
  const runOf = async (number: number) =>
    (
      await database.db
        .select()
        .from(schema.factoryRun)
        .where(
          and(
            eq(schema.factoryRun.organizationId, alpha),
            eq(schema.factoryRun.number, number)
          )
        )
    )[0]

  const labelled = (number: number, labels: string[], sender = ALICE_GH) =>
    fromGitHub("issues", {
      action: "labeled",
      issue: {
        number,
        title: "Refunds say 10 days",
        user: ALICE_GH,
        labels: labels.map((name) => ({ name })),
      },
      label: { name: labels.at(-1) },
      sender,
    })

  it("start from an issue a member labels eve, once, with the classifier at work", async () => {
    await labelled(51, ["bug"])
    await labelled(52, ["eve"], { login: "drive-by", id: 77, type: "User" })
    await labelled(53, ["bug", "eve"])
    await labelled(53, ["bug", "eve", "urgent"])
    const run = await until("the run", () => runOf(53))
    expect(run).toMatchObject({
      repo: "acme/web",
      title: "Refunds say 10 days",
      source: "GitHub",
      status: "running",
      startedBy: alice.userId,
    })
    expect(run.stations.map((station) => station.state)).toEqual([
      "running",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
    ])
    await new Promise((resolve) => setTimeout(resolve, 2_000))
    expect(await runOf(51)).toBeUndefined()
    expect(await runOf(52)).toBeUndefined()
    const runs = await database.db
      .select()
      .from(schema.factoryRun)
      .where(eq(schema.factoryRun.number, 53))
    expect(runs).toHaveLength(1)
    // The run's turn answers on the issue.
    await until("Eve's line on the issue", async () =>
      services.calls.some(
        (item) =>
          item.method === "POST" &&
          item.path === "/gh/repos/acme/web/issues/53/comments"
      )
    )
  }, 60_000)

  it("move station by station as Eve reports, pause on a question and go on with the answer", async () => {
    const run = (await runOf(53))!
    const wrong = await asAlice("factory_station", {
      runId: run.id,
      station: "analyst",
      state: "done",
    })
    expect(wrong.reply).toContain("is not the station at work")
    await asAlice("factory_station", {
      runId: run.id,
      station: "classifier",
      steps: [{ title: "Read the issue", status: "done" }],
    })
    expect((await getFactoryRun(database.db, alpha, run.id))!.steps).toEqual([
      { title: "Read the issue", status: "done" },
    ])
    await asAlice("factory_station", {
      runId: run.id,
      station: "classifier",
      state: "done",
      result: "A bug in the refunds copy",
    })
    const asked = await asAlice("factory_station", {
      runId: run.id,
      station: "researcher",
      state: "asking",
      question: "Is it 5 working days or 5 days?",
    })
    expect(asked.reply).toContain('"status":"paused"')
    const paused = (await getFactoryRun(database.db, alpha, run.id))!
    expect(paused.stations.slice(0, 2)).toEqual([
      { key: "classifier", state: "done", result: "A bug in the refunds copy" },
      { key: "researcher", state: "asking" },
    ])
    const waiting = await asAlice("factory_station", {
      runId: run.id,
      station: "researcher",
      state: "done",
    })
    expect(waiting.reply).toContain("waits for an answer")

    // Alice answers on the run's page: the agent takes it up once, as her.
    expect(
      await answerFactoryRun(
        database.db,
        alpha,
        alice.userId,
        run.id,
        "5 working days"
      )
    ).toBe(true)
    expect(await ask(`runs/${run.id}`)).toEqual({ ok: true, resumed: true })
    expect(await ask(`runs/${run.id}`)).toEqual({ ok: true, resumed: false })
    const resumed = (await getFactoryRun(database.db, alpha, run.id))!
    expect(resumed.resumeRequestedAt).toBeNull()
    expect(resumed.status).toBe("running")

    for (const station of ["researcher", "analyst", "implementer"] as const)
      await asAlice("factory_station", {
        runId: run.id,
        station,
        state: "done",
        result: `${station} done`,
        ...(station === "implementer"
          ? {
              pullRequest: {
                number: 34,
                title: "Refunds in 5 working days",
                files: 2,
                added: 4,
                removed: 4,
              },
            }
          : {}),
      })
    const done = await asAlice("factory_station", {
      runId: run.id,
      station: "reviewer",
      state: "done",
      result: "Copy and email match",
    })
    expect(done.reply).toContain('"status":"done"')
    const finished = (await getFactoryRun(database.db, alpha, run.id))!
    expect(finished.pullRequest).toEqual({
      number: 34,
      title: "Refunds in 5 working days",
      repo: "acme/web",
      files: 2,
      added: 4,
      removed: 4,
    })
    expect(finished.stations.every((station) => station.state === "done")).toBe(
      true
    )
  }, 180_000)

  it("take no more steps once stopped, and start the failed station again when restarted", async () => {
    await labelled(54, ["eve"])
    const run = await until("the run", () => runOf(54))
    expect(await stopFactoryRun(database.db, alpha, run.id)).toBe(true)
    const refused = await asAlice("factory_station", {
      runId: run.id,
      station: "classifier",
      state: "done",
    })
    expect(refused.reply).toContain("A person stopped this run")
    expect(await ask(`runs/${run.id}`)).toEqual({ ok: true, resumed: false })

    expect(await restartFactoryStation(database.db, alpha, run.id)).toBe(true)
    expect(await ask(`runs/${run.id}`)).toEqual({ ok: true, resumed: true })
    const again = (await getFactoryRun(database.db, alpha, run.id))!
    expect(again.status).toBe("running")
    expect(again.stations[0]).toEqual({ key: "classifier", state: "running" })
  }, 60_000)
})
