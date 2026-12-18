import { createHmac } from "node:crypto"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { saveWorkspaceChannel, schema } from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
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

let database: Awaited<ReturnType<typeof startDatabase>>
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
  agent = await startAgent({
    name: "channels-eval",
    fixture: new URL("./channels-agent.ts", import.meta.url),
    tools: new URL("./channel-tools/", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: { SLACK_SIGNING_SECRET: SIGNING, SLACK_API_BASE_URL: apiBase },
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
  await slack?.stop()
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
    await posted(thread, "Apri la pull request per questa modifica.")
  }, 90_000)
})
