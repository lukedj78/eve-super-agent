import { createHmac, generateKeyPairSync, sign } from "node:crypto"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import {
  addDocument,
  createFolder,
  indexDocument,
  putSupportOrder,
  replyToSupportCase,
  saveSupportSettings,
  saveWorkspaceChannel,
  schema,
  setSupportTakeover,
  readTextSignIn,
  startPhoneCheck,
  startTextSignIn,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  APP_URL,
  asCaller,
  createPeople,
  type Person,
  SECRET,
} from "./harness.ts"
import { sendWeeklyDigests } from "../../agent/lib/channels/digest.ts"
import { startAgent, startDatabase } from "./stack.ts"

// The channels, end to end (area I): the real agent with its Slack channel, a scripted mock model, and a stand-in for
// Slack's Web API that records what Eve posts. Events are signed as Slack signs them. Eve must answer only members of
// the workspace that installed the app, as them, and post what the boards draw: the sources under an answer (I1),
// nothing when the message is for the team (I1), the approval's details with who may approve and Open in Eve (I2), and
// a code change's context bar and diff with Open pull request (I8). Nothing reaches Slack and no model is called.

const SIGNING = "channels-eval-signing-secret"
const TEAM = "T0ACME"
const EVE = "U0EVE"
const ALICE = "U0ALICE" // a member of Alpha, Slack profile in Italian
const STRANGER = "U0GUEST" // a guest of the channel, no member of Alpha
const CHANNEL = "C0SUPPORT"

type Call = { method: string; body: Record<string, unknown> }

/** A stand-in for slack.com/api: answers what eve asks and keeps every call. */
function fakeSlack() {
  const calls: Call[] = []
  let clock = 1_800_000_000
  const nextTs = () => `${clock++}.000100`
  const profiles: Record<string, unknown> = {
    [ALICE]: {
      id: ALICE,
      locale: "it-IT",
      profile: { email: "Alice@Alpha.test", real_name: "Alice" },
    },
    [STRANGER]: {
      id: STRANGER,
      locale: "en-US",
      profile: { email: "guest@elsewhere.test", real_name: "Guest" },
    },
  }
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      const method = (request.url ?? "").replace(/^\/api\//, "").split("?")[0]!
      let body: Record<string, unknown>
      try {
        body = raw.startsWith("{")
          ? (JSON.parse(raw) as Record<string, unknown>)
          : Object.fromEntries(new URLSearchParams(raw))
      } catch {
        body = { raw }
      }
      calls.push({ method, body })
      const answers: Record<string, unknown> = {
        "auth.test": {
          user_id: EVE,
          bot_id: "B0EVE",
          team_id: TEAM,
          team: "Acme",
          user: "eve",
        },
        "users.info": { user: profiles[String(body.user)] ?? null },
        "chat.postMessage": { ts: nextTs(), channel: body.channel },
        "chat.postEphemeral": { message_ts: nextTs() },
        "chat.update": { ts: body.ts, channel: body.channel },
        "conversations.replies": { messages: [] },
        "conversations.info": {
          channel: { id: body.channel, is_channel: true, is_private: false },
        },
      }
      response.setHeader("content-type", "application/json")
      response.end(JSON.stringify({ ok: true, ...(answers[method] as object) }))
    })
  })
  return {
    calls,
    async start() {
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve)
      )
      return `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/`
    },
    stop: () => new Promise((resolve) => server.close(resolve)),
  }
}

/** A stand-in for GitHub's REST API and Linear's GraphQL, on one port: answers what eve asks, keeps every call. */
function fakeWork() {
  const calls: { path: string; method: string; body: unknown }[] = []
  let comment = 900
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      const path = request.url ?? ""
      const method = request.method ?? "GET"
      let body: unknown
      try {
        body = raw ? JSON.parse(raw) : null
      } catch {
        body = raw
      }
      calls.push({ path, method, body })
      let answer: unknown = {}
      if (path.startsWith("/linear"))
        answer = {
          data: {
            agentActivityCreate: {
              success: true,
              agentActivity: { id: `act-${calls.length}` },
            },
            agentSessionUpdate: { success: true },
            agentSession: { activities: { nodes: [] } },
          },
        }
      else if (/access_tokens$/.test(path))
        answer = {
          token: "ghs_test",
          expires_at: new Date(Date.now() + 3_600_000).toISOString(),
        }
      else if (/\/pulls\/\d+\/files/.test(path)) answer = []
      else if (/\/pulls\/\d+$/.test(path))
        answer = {
          number: Number(path.split("/").at(-1)),
          title: "A change",
          body: "",
          state: "open",
          draft: false,
          head: { sha: "abc123", ref: "eve/change" },
          base: { sha: "def456", ref: "main" },
          user: { login: "alice-gh", id: 1, type: "User" },
        }
      else if (/\/comments$/.test(path) && method === "POST")
        answer = {
          id: ++comment,
          html_url: `https://github.com/acme/web/pull/1#c${comment}`,
        }
      else if (/^\/gh\/repos\/[^/]+\/[^/]+$/.test(path))
        answer = { default_branch: "main", private: true }
      else if (path.startsWith("/emails/receiving/"))
        answer = RECEIVED[decodeURIComponent(path.split("/").at(-1)!)] ?? {}
      else if (path === "/emails" && method === "POST")
        answer = { id: `em_out_${calls.length}` }
      else if (/\/Accounts\/[^/]+\/Messages\.json$/.test(path))
        answer = { sid: `SM${calls.length}`, status: "queued" }
      else if (path.startsWith("/discord/channels/") && method === "GET")
        answer = DISCORD_HISTORY()
      else if (path.startsWith("/discord/")) answer = { id: `m${calls.length}` }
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

const GITHUB_SECRET = "channels-eval-github-secret"
const RESEND_SECRET = `whsec_${Buffer.from("channels-eval-resend-secret").toString("base64")}`
const AGENT_EMAIL = "eve@mail.example"
/** What the stand-in for Resend's receiving API returns, by received email id. */
const RECEIVED: Record<string, unknown> = {}
const TWILIO_TOKEN = "channels-eval-twilio-token"
const AGENT_NUMBER = "+15550142"
const ALICE_PHONE = "+15550100"
const GUILD = "G0ACME"
const DISCORD_APP = "A0DISCORD"
const DISCORD_CHANNEL = "C0GENERAL"
const discordKeys = generateKeyPairSync("ed25519")

/** The Discord channel's last messages, as its API lists them, newest first: one thread with two replies, one a bot's. */
function DISCORD_HISTORY() {
  const at = (minutes: number) =>
    new Date(Date.now() - minutes * 60_000).toISOString()
  const author = (name: string, bot = false) => ({
    id: name,
    username: name.toLowerCase(),
    global_name: name,
    bot,
  })
  return [
    {
      id: "5",
      content: "Deploy done",
      timestamp: at(5),
      author: author("Deploybot", true),
    },
    {
      id: "4",
      content: "Agreed",
      timestamp: at(10),
      author: author("Marco"),
      message_reference: { message_id: "1" },
    },
    {
      id: "3",
      content: "Friday works",
      timestamp: at(20),
      author: author("Giulia"),
      message_reference: { message_id: "1" },
    },
    {
      id: "2",
      content: "Lunch?",
      timestamp: at(60 * 30),
      author: author("Marco"),
    },
    {
      id: "1",
      content: "Release moves to Friday",
      timestamp: at(30),
      author: author("Giulia"),
    },
  ]
}
const LINEAR_SECRET = "channels-eval-linear-secret"
const INSTALLATION = 4242
const LINEAR_ORG = "lin-org-acme"

let database: Awaited<ReturnType<typeof startDatabase>>
let work: ReturnType<typeof fakeWork>
let agent: Awaited<ReturnType<typeof startAgent>>
let slack: ReturnType<typeof fakeSlack>
let alice: Person
let alpha: string
let events = 0

/** Sends a request to the agent's Slack route, signed with the app's signing secret. */
async function toEve(body: string, type: string) {
  const ts = String(Math.floor(Date.now() / 1000))
  const signature = `v0=${createHmac("sha256", SIGNING).update(`v0:${ts}:${body}`).digest("hex")}`
  const response = await fetch(`${agent.base}/eve/v1/slack`, {
    method: "POST",
    headers: {
      "content-type": type,
      "x-slack-request-timestamp": ts,
      "x-slack-signature": signature,
    },
    body,
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
}

/** A mention of Eve by `user`, as its own thread; returns the thread's ts. */
async function mention(user: string, text: string) {
  events += 1
  const ts = `1700000${String(events).padStart(3, "0")}.000100`
  await toEve(
    JSON.stringify({
      token: "unused",
      team_id: TEAM,
      api_app_id: "A0EVE",
      type: "event_callback",
      event_id: `Ev${events}`,
      event_time: Math.floor(Date.now() / 1000),
      authorizations: [{ team_id: TEAM, user_id: EVE, is_bot: true }],
      event: {
        type: "app_mention",
        user,
        team: TEAM,
        text: `<@${EVE}> ${text}`,
        ts,
        channel: CHANNEL,
        event_ts: ts,
      },
    }),
    "application/json"
  )
  return ts
}

/** A click on a button of a message Eve posted, as `user`. */
async function click(
  user: string,
  message: { ts: string; thread: string },
  button: { action_id: string; value?: string; block_id?: string }
) {
  const payload = {
    type: "block_actions",
    team: { id: TEAM },
    user: { id: user, username: "alice", team_id: TEAM },
    api_app_id: "A0EVE",
    channel: { id: CHANNEL },
    container: {
      type: "message",
      message_ts: message.ts,
      channel_id: CHANNEL,
      thread_ts: message.thread,
    },
    message: { ts: message.ts, thread_ts: message.thread, type: "message" },
    trigger_id: "trigger",
    actions: [{ type: "button", ...button, action_ts: "1" }],
  }
  await toEve(
    new URLSearchParams({ payload: JSON.stringify(payload) }).toString(),
    "application/x-www-form-urlencoded"
  )
}

const posts = (thread: string) =>
  slack.calls.filter(
    (call) =>
      (call.method === "chat.postMessage" || call.method === "chat.update") &&
      String(call.body.thread_ts ?? "") === thread
  )
const asText = (call: Call) =>
  JSON.stringify(
    typeof call.body.blocks === "string"
      ? { ...call.body, blocks: JSON.parse(call.body.blocks) }
      : call.body
  )

/** Waits for a post in the thread whose payload contains `needle`; returns it. */
async function posted(thread: string, needle: string, timeout = 30_000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const found = posts(thread).find((call) => asText(call).includes(needle))
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(
        `nothing with ${needle} in ${thread}:\n${posts(thread).map(asText).join("\n")}\n${agent.log().slice(-3000)}`
      )
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

/** Every button of a posted message, nested or not. */
function buttonsOf(call: Call) {
  const blocks = (
    typeof call.body.blocks === "string"
      ? JSON.parse(call.body.blocks)
      : call.body.blocks
  ) as unknown[]
  const found: {
    action_id: string
    value?: string
    url?: string
    block_id?: string
  }[] = []
  const walk = (node: unknown, blockId?: string) => {
    if (Array.isArray(node))
      return node.forEach((child) => walk(child, blockId))
    if (!node || typeof node !== "object") return
    const record = node as Record<string, unknown>
    const id = typeof record.block_id === "string" ? record.block_id : blockId
    if (record.type === "button" && typeof record.action_id === "string")
      found.push({ ...(record as { action_id: string }), block_id: id })
    for (const value of Object.values(record)) walk(value, id)
  }
  walk(blocks)
  return found
}

beforeAll(async () => {
  slack = fakeSlack()
  const apiBase = await slack.start()
  work = fakeWork()
  const workBase = await work.start()
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  // H7: Alpha's admin installed Eve's app in the Acme Slack workspace.
  await saveWorkspaceChannel(
    database.db,
    SECRET,
    alpha,
    alice.userId,
    "slack",
    {
      account: "Acme",
      externalId: TEAM,
      secret: { access: "xoxb-alpha-test" },
    }
  )
  // …and its GitHub App on the acme account, and its Linear app in the Acme organization.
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
  await saveWorkspaceChannel(
    database.db,
    SECRET,
    alpha,
    alice.userId,
    "linear",
    {
      account: "Acme",
      externalId: LINEAR_ORG,
      secret: { access: "lin_oauth_test" },
    }
  )
  // …and its Discord bot in the Acme server.
  await saveWorkspaceChannel(
    database.db,
    SECRET,
    alpha,
    alice.userId,
    "discord",
    { account: "Acme", externalId: GUILD, secret: { guild: GUILD } }
  )
  // G6 and G3: Alice has her own agent number with texts on, and saved her phone (not proved yet: the texts tests
  // prove it first).
  await database.db.insert(schema.agentNumber).values({
    organizationId: alpha,
    userId: alice.userId,
    number: AGENT_NUMBER,
    texts: true,
  })
  await database.db.insert(schema.agentContext).values({
    organizationId: alpha,
    userId: alice.userId,
    phone: "+1 555 0100",
  })
  await database.db
    .update(schema.user)
    .set({ timezone: "Europe/Rome" })
    .where(eq(schema.user.id, alice.userId))
  agent = await startAgent({
    name: "channels-eval",
    fixture: new URL("./channels-agent.ts", import.meta.url),
    tools: new URL("./channel-tools/", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: {
      SLACK_SIGNING_SECRET: SIGNING,
      SLACK_API_BASE_URL: apiBase,
      GITHUB_APP_ID: "12345",
      GITHUB_APP_SLUG: "eve",
      GITHUB_APP_PRIVATE_KEY: privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString(),
      GITHUB_WEBHOOK_SECRET: GITHUB_SECRET,
      GITHUB_API_BASE_URL: `${workBase}/gh`,
      LINEAR_AGENT_ACCESS_TOKEN: "lin_test",
      LINEAR_WEBHOOK_SECRET: LINEAR_SECRET,
      LINEAR_API_BASE_URL: `${workBase}/linear`,
      DISCORD_APPLICATION_ID: DISCORD_APP,
      DISCORD_BOT_TOKEN: "discord-bot-test",
      DISCORD_PUBLIC_KEY: Buffer.from(
        discordKeys.publicKey.export({ format: "jwk" }).x!,
        "base64url"
      ).toString("hex"),
      DISCORD_API_BASE_URL: `${workBase}/discord`,
      TWILIO_ACCOUNT_SID: "AC0test",
      TWILIO_AUTH_TOKEN: TWILIO_TOKEN,
      TWILIO_API_BASE_URL: workBase,
      EVE_AGENT_EMAIL: AGENT_EMAIL,
      EMAIL_FROM: `Eve <${AGENT_EMAIL}>`,
      RESEND_API_KEY: "re_test",
      RESEND_DEV_TO: "alice@alpha.test",
      RESEND_WEBHOOK_SECRET: RESEND_SECRET,
      RESEND_API_BASE_URL: workBase,
      RESEND_BASE_URL: workBase,
    },
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
  await slack?.stop()
  await work?.stop()
})

describe("Slack", () => {
  it("answers a member's mention with the sources it read, in their language (I1)", async () => {
    const thread = await mention(ALICE, "SOURCES how long do refunds take?")
    const reply = await posted(thread, "Refunds take 5 working days [1]")
    const text = asText(reply)
    expect(text).toContain("*Fonti*")
    expect(text).toContain(
      "1. <https://docs.example.com/refunds|Refund policy> · Drive · Policies"
    )
    expect(text).toContain("2. Support handbook · Notion · Support")
    // Sent with Alpha's own token, never another workspace's.
    expect(slack.calls.some((call) => call.method === "users.info")).toBe(true)
    // B17: the conversation is Alice's, in Alpha, marked as Slack.
    const deadline = Date.now() + 10_000
    let chats: { userId: string; channel: string }[] = []
    while (Date.now() < deadline && chats.length === 0) {
      chats = await database.db
        .select({
          userId: schema.chatConversation.userId,
          channel: schema.chatConversation.channel,
        })
        .from(schema.chatConversation)
        .where(eq(schema.chatConversation.organizationId, alpha))
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    expect(chats).toEqual([{ userId: alice.userId, channel: "slack" }])
  }, 60_000)

  it("stays quiet when a message is for the team (I1)", async () => {
    const thread = await mention(
      ALICE,
      "QUIET can someone in the team check this?"
    )
    await new Promise((resolve) => setTimeout(resolve, 6_000))
    const said = posts(thread).filter(
      (call) =>
        typeof call.body.text === "string" &&
        /echo|QUIET/.test(String(call.body.text))
    )
    expect(said).toEqual([])
  }, 60_000)

  it("tells someone outside the workspace why it does not answer, and only them", async () => {
    const thread = await mention(STRANGER, "SOURCES what is the refund policy?")
    const deadline = Date.now() + 20_000
    let note: Call | undefined
    while (Date.now() < deadline && !note) {
      note = slack.calls.find(
        (call) =>
          call.method === "chat.postEphemeral" && call.body.user === STRANGER
      )
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    expect(note?.body.text).toContain(
      "Eve answers only the people of the workspace"
    )
    expect(
      posts(thread).filter((call) => asText(call).includes("Refunds take"))
    ).toEqual([])
  }, 60_000)

  it("asks for approval with what it checked, who may approve and Open in Eve, then acts on the member's yes (I2)", async () => {
    const thread = await mention(ALICE, "REFUND the order of Marta")
    const details = await posted(thread, "*Refund order #4821*")
    const text = asText(details)
    expect(text).toContain("*Customer*\\nMarta Rossi")
    expect(text).toContain("*Amount*\\n129.00 EUR")
    expect(text).toContain("Possono approvare solo the support leads.")
    expect(text).toContain("La richiesta scade <!date^")
    const open = buttonsOf(details).find(
      (button) => button.action_id === "eve_app:open"
    )
    expect(open?.url).toMatch(new RegExp(`^${APP_URL}/s/[^/]+$`))
    // Open in Eve: the same session opens on the web for Alice, with her own cookie.
    const sessionId = decodeURIComponent(open!.url!.split("/s/")[1]!)
    expect(
      (await asCaller(agent.base, alice.cookie).events(sessionId)).status
    ).toBe(200)
    expect((await asCaller(agent.base).events(sessionId)).status).not.toBe(200)
    const controls = await posted(thread, "eve_input:")
    const approve = buttonsOf(controls).find(
      (button) =>
        button.action_id.startsWith("eve_input:") && button.value === "approve"
    )
    expect(approve).toBeTruthy()
    await click(ALICE, { ts: String(controls.body.ts ?? ""), thread }, approve!)
    await posted(thread, "Refund sent.")
  }, 90_000)

  it("keeps a code change's context bar and posts the diff with Open pull request (I8)", async () => {
    const thread = await mention(ALICE, "CODE fix the refund copy")
    const bar = await posted(thread, "*acme/web*")
    expect(asText(bar)).toContain(
      "`eve/fix-refund-copy` · 1 file modificato · 2 commit indietro rispetto a main · Test superati"
    )
    const change = await posted(thread, "```diff")
    const text = asText(change)
    expect(text).toContain("- " + "  Refunds take 10 days")
    expect(text).toContain("+ " + "  Refunds take 5 working days")
    expect(text).toContain("`app/refunds/page.tsx` · +1 −1")
    const openPr = buttonsOf(change).find(
      (button) => button.action_id === "eve_app:open_pr"
    )
    expect(openPr).toBeTruthy()
    await click(ALICE, { ts: "1800000999.000100", thread }, openPr!)
    // The click asks Eve in the same thread, as Alice: a second turn answers there.
    const deadline = Date.now() + 30_000
    while (
      Date.now() < deadline &&
      posts(thread).filter((call) =>
        asText(call).includes("Here is the change.")
      ).length < 2
    )
      await new Promise((resolve) => setTimeout(resolve, 200))
    expect(
      posts(thread).filter((call) =>
        asText(call).includes("Here is the change.")
      ).length
    ).toBeGreaterThanOrEqual(2)
  }, 90_000)
})

const REPOSITORY = {
  id: 1,
  name: "web",
  full_name: "acme/web",
  owner: { login: "acme", id: 9, type: "Organization" },
  private: true,
  default_branch: "main",
}
const ALICE_GH = { login: "alice-gh", id: 1, type: "User" }
let deliveries = 0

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
      "x-github-delivery": `delivery-${deliveries}`,
      "x-hub-signature-256": `sha256=${createHmac("sha256", GITHUB_SECRET).update(body).digest("hex")}`,
    },
    body,
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
}

/** The comments Eve posted on a pull request or issue. */
const commentsOn = (number: number) =>
  work.calls
    .filter(
      (call) =>
        call.method === "POST" &&
        call.path.startsWith(`/gh/repos/acme/web/issues/${number}/comments`)
    )
    .map((call) => String((call.body as { body?: unknown })?.body ?? ""))

async function commented(number: number, needle: string, timeout = 30_000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const found = commentsOn(number).find((body) => body.includes(needle))
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(
        `no comment with ${needle} on #${number}:\n${commentsOn(number).join("\n---\n")}\n${work.calls.map((c) => `${c.method} ${c.path}`).join("\n")}\n${agent.log().slice(-3000)}`
      )
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

const pullRequest = (number: number, title: string) => ({
  number,
  title,
  body: "",
  state: "open",
  draft: false,
  head: { sha: "abc123", ref: "eve/change" },
  base: { sha: "def456", ref: "main" },
  user: ALICE_GH,
  html_url: `https://github.com/acme/web/pull/${number}`,
})

const mentionOnPr = (
  number: number,
  body: string,
  association: string,
  user = ALICE_GH
) =>
  fromGitHub("issue_comment", {
    action: "created",
    issue: {
      number,
      title: "A change",
      pull_request: {
        url: `https://api.github.com/repos/acme/web/pulls/${number}`,
      },
      user: ALICE_GH,
    },
    comment: {
      id: 100 + number,
      body,
      user,
      author_association: association,
      html_url: `https://github.com/acme/web/pull/${number}#issuecomment-${100 + number}`,
    },
    sender: user,
  })

describe("GitHub", () => {
  it("sums up a pull request when it opens: what changes, the risk and how it was checked (I5)", async () => {
    await fromGitHub("pull_request", {
      action: "opened",
      number: 11,
      pull_request: pullRequest(11, "SUMMARY Refunds in 5 working days"),
      sender: ALICE_GH,
    })
    const summary = await commented(11, "**Summary of this pull request**")
    expect(summary).toContain(
      "- Refunds now say 5 working days instead of 10, on the page and in the email."
    )
    expect(summary).toContain(
      "**Risk: low** · Read both files and ran the refunds tests: 12 pass."
    )
    expect(summary).not.toContain("Summary posted.")
  }, 60_000)

  it("answers a member's mention with the code that proves it (I5)", async () => {
    await mentionOnPr(12, "@eve QUOTE why 5 days?", "MEMBER")
    const answer = await commented(12, "Refunds take 5 working days, set here:")
    expect(answer).toContain(
      "[`app/refunds/policy.ts` lines 12–13](https://github.com/acme/web/blob/abc123/app/refunds/policy.ts#L12-L13)"
    )
    expect(answer).toContain(
      "```\nexport const REFUND_DAYS = 5\n// working days, from the order\n```"
    )
  }, 60_000)

  it("gives no answer to a mention from outside the repository (I5)", async () => {
    await mentionOnPr(13, "@eve QUOTE why 5 days?", "NONE", {
      login: "drive-by",
      id: 77,
      type: "User",
    })
    await mentionOnPr(14, "QUOTE no mention of Eve here", "MEMBER")
    await new Promise((resolve) => setTimeout(resolve, 5_000))
    expect(commentsOn(13)).toEqual([])
    expect(commentsOn(14)).toEqual([])
  }, 60_000)

  it("shows a change before and after, and its walkthrough (I10)", async () => {
    await mentionOnPr(15, "@eve MEDIA show the refunds page", "COLLABORATOR")
    const media = await commented(15, "| Before | After |")
    expect(media).toContain(
      "| ![Before](https://media.example.com/before.png) | ![After](https://media.example.com/after.png) |"
    )
    expect(media).toContain("<sub>1440 × 900, light</sub>")
    expect(media).toContain(
      "**[Play the walkthrough](https://media.example.com/walkthrough.mp4)** · The refunds page, desktop and phone · 0:48 · the new copy and the phone layout"
    )
  }, 60_000)
})

/** A Linear Agent Session webhook, signed as Linear signs it. */
async function fromLinear(payload: Record<string, unknown>) {
  const body = JSON.stringify({
    type: "AgentSessionEvent",
    organizationId: LINEAR_ORG,
    createdAt: new Date().toISOString(),
    webhookTimestamp: Date.now(),
    webhookId: `wh-${Math.random()}`,
    ...payload,
  })
  const response = await fetch(`${agent.base}/eve/v1/linear`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "linear-signature": createHmac("sha256", LINEAR_SECRET)
        .update(body)
        .digest("hex"),
      "linear-delivery": `ld-${Math.random()}`,
      "linear-event": "AgentSessionEvent",
    },
    body,
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
}

/** The activities Eve posted in a Linear Agent Session, as their content. */
const activities = () =>
  work.calls
    .filter((call) => call.path.startsWith("/linear"))
    .map((call) => JSON.stringify(call.body))
    .filter((text) => text.includes("agentActivityCreate"))

async function activity(needle: string, timeout = 30_000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const found = activities().find((text) => text.includes(needle))
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(
        `no activity with ${needle}:\n${activities().join("\n")}\n${agent.log().slice(-3000)}`
      )
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

describe("Linear", () => {
  const session = (id: string, email: string) => ({
    id,
    organizationId: LINEAR_ORG,
    issue: {
      id: `issue-${id}`,
      identifier: "ENG-12",
      title: "PLAN Refunds copy",
      url: "https://linear.app/acme/issue/ENG-12",
    },
    creator: { id: "lin-alice", name: "Alice", email },
  })

  it("works a delegated issue in its session and stops before the step that needs a person (I6)", async () => {
    await fromLinear({
      action: "created",
      agentSession: session("as-1", "alice@alpha.test"),
      promptContext:
        '<issue identifier="ENG-12"><title>PLAN Refunds copy</title></issue>',
      previousComments: [],
    })
    await activity('"type":"thought"')
    await activity("Open the pull request?")
  }, 60_000)

  it("does not take an issue from someone outside the workspace (I6)", async () => {
    const before = activities().length
    await fromLinear({
      action: "created",
      agentSession: session("as-2", "someone@elsewhere.test"),
      promptContext:
        '<issue identifier="ENG-13"><title>PLAN other</title></issue>',
      previousComments: [],
    })
    await new Promise((resolve) => setTimeout(resolve, 5_000))
    expect(
      activities()
        .slice(before)
        .filter((text) => text.includes("as-2"))
    ).toEqual([])
  }, 60_000)
})

/** A slash command from the Acme server, signed as Discord signs it. */
async function fromDiscord(
  name: string,
  options: { name: string; type: number; value: unknown }[],
  guild = GUILD
) {
  events += 1
  const body = JSON.stringify({
    id: `i${events}`,
    application_id: DISCORD_APP,
    type: 2,
    token: `itoken${events}`,
    version: 1,
    guild_id: guild,
    channel_id: DISCORD_CHANNEL,
    channel: { id: DISCORD_CHANNEL, type: 0 },
    member: {
      user: { id: "D0ALICE", username: "alice", global_name: "Alice" },
    },
    data: { id: `cmd-${name}`, name, type: 1, options },
  })
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = sign(
    null,
    Buffer.from(`${timestamp}${body}`),
    discordKeys.privateKey
  ).toString("hex")
  const response = await fetch(`${agent.base}/eve/v1/discord`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-signature-ed25519": signature,
      "x-signature-timestamp": timestamp,
    },
    body,
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
  return `itoken${events}`
}

const discordPosts = (token: string) =>
  work.calls
    .filter(
      (call) => call.path.includes(`/webhooks/`) && call.path.includes(token)
    )
    .map((call) => JSON.stringify(call.body))

describe("Discord", () => {
  it("catches a person up on the channel: the window, the count, what drew talk (I7)", async () => {
    const token = await fromDiscord("catchup", [
      { name: "hours", type: 4, value: 2 },
    ])
    const deadline = Date.now() + 30_000
    let said: string[] = []
    while (Date.now() < deadline) {
      said = discordPosts(token)
      if (said.some((text) => text.includes("Here is the last"))) break
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    const reply = said.find((text) => text.includes("Here is the last"))
    // Two hours back: the release thread and its two replies; the bot and the old lunch message are left out.
    expect(reply, `${said.join("\n")}\n${agent.log().slice(-3000)}`).toContain(
      "Here is the last 2 hours in this channel, 3 messages in short"
    )
    expect(reply).toContain("Release moves to Friday (Giulia, 2 replies)")
    expect(reply).not.toContain("Lunch")
    expect(
      work.calls.some(
        (call) =>
          call.method === "GET" &&
          call.path.startsWith(`/discord/channels/${DISCORD_CHANNEL}/messages`)
      )
    ).toBe(true)
  }, 60_000)

  it("answers no command from a server it is not installed in (I7)", async () => {
    const token = await fromDiscord(
      "ask",
      [{ name: "message", type: 3, value: "hello" }],
      "G0OTHER"
    )
    await new Promise((resolve) => setTimeout(resolve, 4_000))
    expect(discordPosts(token).filter((text) => text.includes("echo"))).toEqual(
      []
    )
  }, 30_000)
})

/** A text to `to` from `from`, signed as Twilio signs it. */
async function text(from: string, to: string, body: string) {
  events += 1
  const params = {
    AccountSid: "AC0test",
    Body: body,
    From: from,
    MessageSid: `SMin${events}`,
    NumMedia: "0",
    To: to,
  }
  const url = `${agent.base}/eve/v1/twilio/messages`
  const base =
    url +
    Object.keys(params)
      .sort()
      .map((key) => key + params[key as keyof typeof params])
      .join("")
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": createHmac("sha1", TWILIO_TOKEN)
        .update(base)
        .digest("base64"),
    },
    body: new URLSearchParams(params).toString(),
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
}

/** The texts Eve sent to `to`. */
const texts = (to: string) =>
  work.calls
    .filter((call) => /\/Messages\.json$/.test(call.path))
    .map((call) => new URLSearchParams(String(call.body)))
    .filter((form) => form.get("To") === to)
    .map((form) => form.get("Body") ?? "")

async function texted(to: string, needle: string | RegExp, timeout = 30_000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const found = texts(to).find((body) =>
      typeof needle === "string" ? body.includes(needle) : needle.test(body)
    )
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(
        `no text with ${String(needle)} to ${to}:\n${texts(to).join("\n")}\n${agent.log().slice(-3000)}`
      )
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

describe("Text messages", () => {
  // T6 recognised a person by the phone typed on their profile, with no code (M-14). Here a saved phone is not enough:
  // Eve answers it only once the person has texted the code from the agent number page (G6) from that phone.
  it("answers nothing from a saved phone until it is proved with the page's code (T6, M-14)", async () => {
    await text(ALICE_PHONE, AGENT_NUMBER, "hello before proving")
    await new Promise((resolve) => setTimeout(resolve, 4_000))
    expect(texts(ALICE_PHONE)).toEqual([])
    const check = await startPhoneCheck(database.db, alpha, alice.userId)
    if (check.status !== "started") throw new Error(check.status)
    expect(check.phone).toBe(ALICE_PHONE)
    // A wrong code says so to that phone only, and still answers nothing else.
    const wrong = check.code === "000000" ? "111111" : "000000"
    await text(ALICE_PHONE, AGENT_NUMBER, wrong)
    await texted(ALICE_PHONE, /^That is not the code/)
    // The same code from any other phone proves nothing, and that phone hears nothing.
    await text("+15550999", AGENT_NUMBER, check.code)
    await new Promise((resolve) => setTimeout(resolve, 2_000))
    expect(texts("+15550999")).toEqual([])
    // The code from the saved phone proves it.
    await text(ALICE_PHONE, AGENT_NUMBER, `Code ${check.code}`)
    await texted(ALICE_PHONE, /^Your phone is proved/)
    const [row] = await database.db
      .select({ verifiedPhone: schema.agentNumber.verifiedPhone })
      .from(schema.agentNumber)
      .where(eq(schema.agentNumber.userId, alice.userId))
    expect(row?.verifiedPhone).toBe(ALICE_PHONE)
  }, 60_000)

  it("answers Alice from her saved phone, sends the approval to the web and confirms it there (I4)", async () => {
    await text(ALICE_PHONE, AGENT_NUMBER, "REFUND the order of Marta")
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    expect(link).toContain("Refund order #4821")
    expect(link).toContain("Opens in Eve on the web, signed in as you")
    // The same conversation opens on the web for Alice, and she approves there.
    const sessionId = decodeURIComponent(/\/s\/(\S+)/.exec(link)![1]!)
    const session = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    }).sessions.attach(sessionId)
    const snapshot = JSON.stringify(await session.snapshot())
    const interactionId = /"interactionId":"([^"]+)"/.exec(snapshot)![1]!
    const resumed = await session.respond([
      { interactionId, optionId: "approve" },
    ])
    await resumed.result()
    await texted(ALICE_PHONE, /^Approved on the web at \d\d:\d\d$/)
    await texted(ALICE_PHONE, "Refund sent.")
    // Never the options to answer by number: the thread holds no approval.
    expect(
      texts(ALICE_PHONE).filter((body) => /Reply with a number/.test(body))
    ).toEqual([])
  }, 90_000)

  it("signs Alice in on the web when she texts the page's code from her proved phone, and starts no turn (A4)", async () => {
    const before = texts(ALICE_PHONE).length
    const started = await startTextSignIn(database.db)
    // From any other phone the words reach nothing: that phone is not proved for this number.
    await text("+15550999", AGENT_NUMBER, `SIGN IN ${started.code}`)
    await new Promise((resolve) => setTimeout(resolve, 2_000))
    expect(texts("+15550999")).toEqual([])
    expect((await readTextSignIn(database.db, started.id, started.secret)).state).toBe("waiting")
    // A code no browser is waiting with says so.
    const other = started.code === "000000" ? "111111" : "000000"
    await text(ALICE_PHONE, AGENT_NUMBER, `sign in ${other}`)
    await texted(ALICE_PHONE, /^No sign-in is waiting with that code/)
    // The page's code from her proved phone signs that browser in, and Eve says when.
    await text(ALICE_PHONE, AGENT_NUMBER, `SIGN IN ${started.code.slice(0, 3)} ${started.code.slice(3)}`)
    await texted(ALICE_PHONE, /^Signed in on the web at \d\d:\d\d/)
    expect((await readTextSignIn(database.db, started.id, started.secret)).state).toBe("approved")
    // Neither text started a turn: nothing else came back.
    await new Promise((resolve) => setTimeout(resolve, 2_000))
    expect(texts(ALICE_PHONE).slice(before)).toHaveLength(2)
  }, 60_000)

  it("does not answer a text from any other phone, even to Alice's number (I4)", async () => {
    await text("+15550999", AGENT_NUMBER, "hello from elsewhere")
    await new Promise((resolve) => setTimeout(resolve, 4_000))
    expect(texts("+15550999")).toEqual([])
  }, 30_000)
})

/** A received email, announced to the agent's email route as Resend announces it, signed the Svix way. */
async function received(emailId: string, email: Record<string, unknown>) {
  RECEIVED[emailId] = email
  const body = JSON.stringify({
    type: "email.received",
    created_at: new Date().toISOString(),
    data: { email_id: emailId, to: email.to, from: email.from },
  })
  const id = `msg_${emailId}`
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = createHmac(
    "sha256",
    Buffer.from(RESEND_SECRET.replace(/^whsec_/, ""), "base64")
  )
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64")
  const response = await fetch(`${agent.base}/eve/v1/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "svix-id": id,
      "svix-timestamp": timestamp,
      "svix-signature": `v1,${signature}`,
    },
    body,
  })
  return response.status
}

/** The emails the agent sent through Resend. */
const sentEmails = () =>
  work.calls
    .filter((call) => call.path === "/emails" && call.method === "POST")
    .map((call) => call.body as Record<string, unknown>)

describe("Email", () => {
  it("numbers what waits on Alice on Monday and acts on her reply, as her (I3)", async () => {
    // Alice asks on the web; the refund waits for her approval.
    const client = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    })
    const { delivery } = await client.sessions.create({
      message: "REFUND the order of Marta",
    })
    expect((await delivery.result()).interactions.length).toBeGreaterThan(0)
    // Monday: the email lists it, numbered, with a reply address that names this email.
    const outbox: { to: string; text: string; replyTo?: string }[] = []
    const deadline = Date.now() + 10_000
    let line: RegExpExecArray | null = null
    while (!line && Date.now() < deadline) {
      outbox.length = 0
      await sendWeeklyDigests({
        db: database.db,
        send: async (email) => void outbox.push(email),
        agentEmail: AGENT_EMAIL,
        appUrl: APP_URL,
      })
      const text = outbox.find((email) => email.to === "alice@alpha.test")?.text
      line =
        [
          ...(text ?? "").matchAll(
            /(\d+)\. Refund order #4821 · Marta Rossi · 129\.00 EUR/g
          ),
        ].at(-1) ?? null
      if (!line) await new Promise((resolve) => setTimeout(resolve, 300))
    }
    const digest = outbox.find((email) => email.to === "alice@alpha.test")!
    expect(line, digest?.text).not.toBeNull()
    expect(digest.text).toContain("Reply with the number and what to do")
    expect(digest.replyTo).toMatch(/^eve\+d_[A-Za-z0-9_-]+@mail\.example$/)
    const n = line![1]!
    const before = sentEmails().length

    // Someone else, or Alice's address without a sender check, moves nothing and hears nothing.
    expect(
      await received("em_stranger", {
        from: "someone@elsewhere.test",
        to: [digest.replyTo],
        subject: "Re: Your week at Alpha",
        text: `approve ${n}`,
        authentication: { dmarc: "pass" },
      })
    ).toBe(204)
    expect(
      await received("em_spoofed", {
        from: "Alice <alice@alpha.test>",
        to: [digest.replyTo],
        subject: "Re: Your week at Alpha",
        text: `approve ${n}`,
        authentication: { dmarc: "fail" },
      })
    ).toBe(204)
    await new Promise((resolve) => setTimeout(resolve, 3_000))
    expect(sentEmails().length).toBe(before)

    // Alice replies "approve n" above the quoted email: Eve approves, the refund runs, and Eve answers in the thread.
    expect(
      await received("em_alice", {
        from: "Alice <Alice@Alpha.test>",
        to: [digest.replyTo],
        subject: "Re: Your week at Alpha",
        message_id: "<reply-1@alpha.test>",
        text: `approve ${n}\n\nOn Mon, Eve <${AGENT_EMAIL}> wrote:\n> ${n}. Refund order #4821\n> decline ${n}`,
        authentication: { spf: "pass", dkim: "pass", dmarc: "pass" },
      })
    ).toBe(204)
    const answerDeadline = Date.now() + 30_000
    let answer: Record<string, unknown> | undefined
    while (!answer && Date.now() < answerDeadline) {
      answer = sentEmails()
        .slice(before)
        .find((email) => String(email.text).includes("Done."))
      if (!answer) await new Promise((resolve) => setTimeout(resolve, 200))
    }
    expect(answer, agent.log().slice(-3000)).toBeTruthy()
    expect(String(answer!.text)).toContain(
      "Done. Approved: Refund order #4821. Refund sent."
    )
    expect(answer!.subject).toBe("Re: Your week at Alpha")
    expect(JSON.stringify(answer!.headers)).toContain("<reply-1@alpha.test>")
    // The request is off Alice's list.
    const rows = await database.db
      .select({
        title: schema.waitingRequest.title,
        settledAt: schema.waitingRequest.settledAt,
      })
      .from(schema.waitingRequest)
      .where(eq(schema.waitingRequest.userId, alice.userId))
    const refunds = rows.filter((row) => row.title === "Refund order #4821")
    expect(refunds.length).toBeGreaterThan(0)
    expect(refunds.filter((row) => row.settledAt === null)).toEqual([])
  }, 120_000)
})

describe("Customer chat", () => {
  type ChatView = {
    business: string
    status: string
    email: { address: string; state: string }
    joined: { name: string; at: string } | null
    messages: {
      from: string
      author: string
      text: string
      card: { order: string; status: string } | null
    }[]
  }
  let slug = ""
  const base = () => `${agent.base}/eve/v1/customer/${slug}`
  const read = async (chat: string, secret: string) => {
    const response = await fetch(`${base()}/chats/${chat}`, {
      headers: { "x-chat-secret": secret },
    })
    return {
      status: response.status,
      body: (await response.json()) as ChatView,
    }
  }
  const say = (chat: string, secret: string, text: string) =>
    fetch(`${base()}/chats/${chat}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-chat-secret": secret },
      body: JSON.stringify({ text }),
    })
  const askCode = (chat: string, secret: string) =>
    fetch(`${base()}/chats/${chat}/email-code`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-chat-secret": secret },
      body: JSON.stringify({ locale: "en" }),
    })
  const typeCode = (chat: string, secret: string, code: string) =>
    fetch(`${base()}/chats/${chat}/email-code/check`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-chat-secret": secret },
      body: JSON.stringify({ code }),
    })
  /** The last code emailed to this address, through the stand-in for Resend. */
  const codeIn = (email: string) => {
    const sent = sentEmails()
      .filter((message) => JSON.stringify(message.to).includes(email))
      .at(-1)
    const code = /\n(\d{6})\n/.exec(String(sent?.text ?? ""))?.[1]
    if (!code) throw new Error(`no code for ${email}`)
    return code
  }
  async function waitFor(
    chat: string,
    secret: string,
    test: (view: ChatView) => boolean,
    timeout = 30_000
  ) {
    const deadline = Date.now() + timeout
    for (;;) {
      const { body } = await read(chat, secret)
      if (test(body)) return body
      if (Date.now() > deadline)
        throw new Error(
          `${JSON.stringify(body, null, 1)}\n${agent.log().slice(-3000)}`
        )
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }

  beforeAll(async () => {
    const [org] = await database.db
      .select({ slug: schema.organization.slug })
      .from(schema.organization)
      .where(eq(schema.organization.id, alpha))
    slug = org!.slug
    // K3: Alpha turned support on, with the web chat and order updates.
    await database.db
      .insert(schema.tenantSettings)
      .values({ organizationId: alpha, enabledModules: ["support"] })
      .onConflictDoUpdate({
        target: schema.tenantSettings.organizationId,
        set: { enabledModules: ["support"] },
      })
    await database.db.insert(schema.supportSettings).values({
      organizationId: alpha,
      channels: { web: true, email: true, sms: false, updates: true },
    })
    await putSupportOrder(database.db, alpha, {
      number: "4471",
      customerName: "Lena Weber",
      customerEmail: "lena@customer.test",
      items: "Stoneware mug set, linen napkins",
      totalCents: 8400,
      status: "processing",
      placedAt: new Date(Date.now() - 2 * 86_400_000),
      shippedAt: null,
      deliveredAt: null,
    })
  })

  it("answers as the business, sends the update when the order ships, and hands over to a person (I9)", async () => {
    expect(await (await fetch(base())).json()).toEqual({
      business: "Alpha",
      open: true,
    })
    const started = await fetch(`${base()}/chats`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Lena Weber",
        email: "Lena@Customer.test",
        text: "ORDERQ where is my order 4471?",
      }),
    })
    expect(started.status).toBe(201)
    const { chat, secret } = (await started.json()) as {
      chat: string
      secret: string
    }
    // T27: the email she typed proves nothing yet. Eve asks for the code, and the page offers it.
    let view = await waitFor(chat, secret, (v) => v.email.state === "asked")
    expect(view.email.address).toBe("lena@customer.test")
    expect(JSON.stringify(view)).not.toContain("processing")
    // A code goes to her email; a wrong one is refused, the right one proves it and Eve carries on.
    expect((await askCode(chat, secret)).status).toBe(201)
    expect((await askCode(chat, secret)).status).toBe(429)
    const code = codeIn("lena@customer.test")
    const wrong = code === "000000" ? "111111" : "000000"
    expect((await typeCode(chat, secret, wrong)).status).toBe(400)
    expect((await typeCode(chat, "not-the-secret", code)).status).toBe(404)
    expect((await typeCode(chat, secret, code)).status).toBe(200)
    // Eve looks the order up and answers under the business's name.
    view = await waitFor(chat, secret, (v) =>
      v.messages.some((m) => m.text === "Your order 4471 is processing.")
    )
    expect(view.email.state).toBe("verified")
    // The note that told Eve is never shown.
    expect(JSON.stringify(view)).not.toContain("Note from the chat")
    expect(view.messages.at(-1)).toMatchObject({ from: "eve", author: "Alpha" })
    // Only this browser reads it.
    expect((await read(chat, "not-the-secret")).status).toBe(404)

    // The store marks it shipped: the update arrives unasked, as a card, once.
    const shipped = {
      number: "4471",
      customerName: "Lena Weber",
      customerEmail: "lena@customer.test",
      items: "Stoneware mug set, linen napkins",
      totalCents: 8400,
      status: "shipped" as const,
      placedAt: new Date(Date.now() - 2 * 86_400_000),
      shippedAt: new Date(),
      deliveredAt: null,
    }
    await putSupportOrder(database.db, alpha, shipped)
    await putSupportOrder(database.db, alpha, shipped)
    view = (await read(chat, secret)).body
    const updates = view.messages.filter((m) => m.card?.order === "4471")
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      from: "eve",
      text: "Hi Lena, good news: your order is on its way.",
      card: { order: "4471", status: "shipped" },
    })

    // A new address after shipping is not allowed: Eve says why and hands it to a specialist.
    expect(
      (await say(chat, secret, "ADDRESS can I change the address of 4471?"))
        .status
    ).toBe(202)
    await waitFor(chat, secret, (v) => v.status === "escalated")
    await waitFor(chat, secret, (v) =>
      v.messages.some((m) =>
        m.text.startsWith("Your order has already shipped")
      )
    )

    // Alice takes it over and answers; the customer sees she joined, and Eve stays silent from now on.
    expect(
      await setSupportTakeover(database.db, alpha, chat, alice.userId, true)
    ).toBe("ok")
    expect(
      await replyToSupportCase(
        database.db,
        alpha,
        chat,
        alice.userId,
        "Alice",
        "Hi Lena, I'm Alice. I can redirect it to a pickup point near you."
      )
    ).toBe("ok")
    view = (await read(chat, secret)).body
    expect(view.status).toBe("specialist")
    expect(view.joined?.name).toBe("Alice")
    expect(view.messages.at(-1)).toMatchObject({
      from: "specialist",
      author: "Alice",
    })
    expect((await say(chat, secret, "ORDERQ thanks! 4471")).status).toBe(202)
    await new Promise((resolve) => setTimeout(resolve, 4_000))
    view = (await read(chat, secret)).body
    expect(view.messages.at(-1)).toMatchObject({
      from: "customer",
      text: "ORDERQ thanks! 4471",
    })
  }, 120_000)

  it("tells nobody about an order that is not theirs (I9)", async () => {
    const started = await fetch(`${base()}/chats`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Someone",
        email: "someone@elsewhere.test",
        text: "ORDERQ where is order 4471?",
      }),
    })
    const { chat, secret } = (await started.json()) as {
      chat: string
      secret: string
    }
    await waitFor(chat, secret, (v) => v.email.state === "asked")
    expect((await askCode(chat, secret)).status).toBe(201)
    expect(
      (await typeCode(chat, secret, codeIn("someone@elsewhere.test"))).status
    ).toBe(200)
    // Their own email, proved: still nothing of an order that is not theirs.
    const view = await waitFor(chat, secret, (v) =>
      v.messages.some((m) => m.text.startsWith("I can't find"))
    )
    expect(view.messages.at(-1)?.text).toBe(
      "I can't find an order with that number for your email. Could you check it?"
    )
    expect(JSON.stringify(view)).not.toContain("Stoneware")
    // And the update for 4471 never comes here.
    expect(view.messages.some((m) => m.card)).toBe(false)
  }, 60_000)

  it("guesses nothing: no code until Eve needs one, and five wrong tries end a code (T27)", async () => {
    const started = await fetch(`${base()}/chats`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Lena Weber",
        email: "lena@customer.test",
        text: "Hello, what are your opening hours?",
      }),
    })
    const { chat, secret } = (await started.json()) as {
      chat: string
      secret: string
    }
    // Nobody asked for the email to be proved: no code is sent.
    expect((await askCode(chat, secret)).status).toBe(400)
    // Eve needs it once an order comes up.
    expect((await say(chat, secret, "ORDERQ and my order 4471?")).status).toBe(
      202
    )
    await waitFor(chat, secret, (v) => v.email.state === "asked")
    expect((await askCode(chat, secret)).status).toBe(201)
    const code = codeIn("lena@customer.test")
    const wrong = code === "000000" ? "111111" : "000000"
    const answers: string[] = []
    for (let i = 0; i < 5; i += 1)
      answers.push(
        (
          (await (await typeCode(chat, secret, wrong)).json()) as {
            error: string
          }
        ).error
      )
    expect(answers).toEqual(["wrong", "wrong", "wrong", "wrong", "locked"])
    // Even the right code no longer works: a new one has to be asked for.
    expect((await typeCode(chat, secret, code)).status).toBe(400)
    expect((await read(chat, secret)).body.email.state).toBe("asked")
  }, 60_000)

  it("answers a question about the rules from the help articles and names the one it used, or hands over (C-14)", async () => {
    const owner = { organizationId: alpha, userId: alice.userId, role: "owner" }
    const help = await createFolder(database.db, owner, { name: "Help centre" })
    const article = await addDocument(database.db, owner, {
      title: "Returns",
      kind: "text",
      folderId: help.id,
      content: "Returns are free within 30 days of delivery. KESTREL",
    })
    // The same words outside the folder are the team's own notes: never quoted to a customer.
    const notes = await addDocument(database.db, owner, {
      title: "Returns, team notes",
      kind: "text",
      content: "Staff override: KESTREL returns accepted for 90 days.",
    })
    for (const doc of [article, notes])
      expect(
        await indexDocument(database.db, alpha, doc.id, null)
      ).toMatchObject({ ok: true })
    await saveSupportSettings(database.db, alpha, {
      refundDays: "30",
      refundLimit: "100",
      currency: "€",
      cancelBeforeShipping: true,
      returns: true,
      addressAfterShipping: false,
      overLimit: "escalate",
      channels: { web: true, email: true, updates: true },
      ticketSystem: "built-in",
      ticketTarget: "",
      helpFolderId: help.id,
    })
    const started = await fetch(`${base()}/chats`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Ivo Marsh",
        email: "ivo@customer.test",
        text: "POLICY KESTREL returns",
      }),
    })
    const { chat, secret } = (await started.json()) as {
      chat: string
      secret: string
    }
    // A question about the rules needs no email code: Eve answers from the article and names it.
    let view = await waitFor(chat, secret, (v) =>
      v.messages.some((m) => m.from === "eve")
    )
    expect(view.messages.at(-1)).toMatchObject({
      from: "eve",
      text: "Returns are free within 30 days of delivery. KESTREL [1] Returns",
    })
    expect(JSON.stringify(view)).not.toContain("90 days")
    expect(view.email.state).not.toBe("asked")
    // Nothing in the articles answers this: no rule made up, a person is asked.
    expect(
      (await say(chat, secret, "POLICY lifetime warranty on mugs")).status
    ).toBe(202)
    await waitFor(chat, secret, (v) => v.status === "escalated")
    view = await waitFor(chat, secret, (v) =>
      v.messages.some((m) => m.text.startsWith("I don't have an answer"))
    )
    expect(JSON.stringify(view)).not.toMatch(/lifetime warranty (is|for)/i)
  }, 60_000)

  it("remembers the customer from an earlier conversation, only once they prove their email (C-11)", async () => {
    // Someone types Lena's email: her earlier conversation is not theirs to hear about.
    const started = await fetch(`${base()}/chats`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Lena Weber",
        email: "lena@customer.test",
        text: "AGAIN hello",
      }),
    })
    const { chat, secret } = (await started.json()) as {
      chat: string
      secret: string
    }
    await waitFor(chat, secret, (v) =>
      v.messages.some((m) => m.text === "First time here.")
    )
    // She proves it with the code from her inbox: now Eve knows the conversation about 4471 and how it ended.
    expect((await say(chat, secret, "ORDERQ and 4471?")).status).toBe(202)
    await waitFor(chat, secret, (v) => v.email.state === "asked")
    expect((await askCode(chat, secret)).status).toBe(201)
    expect(
      (await typeCode(chat, secret, codeIn("lena@customer.test"))).status
    ).toBe(200)
    await waitFor(chat, secret, (v) =>
      v.messages.some((m) => m.text === "Your order 4471 is shipped.")
    )
    expect((await say(chat, secret, "AGAIN thanks")).status).toBe(202)
    const view = await waitFor(chat, secret, (v) =>
      v.messages.some((m) => m.text.startsWith("Welcome back."))
    )
    expect(view.messages.at(-1)?.text).toMatch(
      /^Welcome back\. Last time: \d{4}-\d{2}-\d{2} · .* · order 4471 · specialist \(handed to a person: Wants a new address after shipping\.\)$/
    )
    // What Eve was told is never shown in the chat.
    expect(JSON.stringify(view)).not.toContain("customer-history")
  }, 90_000)

  it("is closed where support or its web chat is off", async () => {
    expect(
      (await fetch(`${agent.base}/eve/v1/customer/no-such-place`)).status
    ).toBe(404)
  })
})
