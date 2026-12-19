import { createHmac } from "node:crypto"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import {
  addDataRole,
  listChats,
  saveWorkspaceChannel,
  setChannelAccess,
  setModule,
  setPersonAccess,
  setWatchMode,
  watchChannel,
} from "@eve-super-agent/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  APP_URL,
  asCaller,
  createPeople,
  type Person,
  SECRET,
} from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// Who can use Eve (H8) and what Eve reads in a channel (H12), end to end: the real agent with its Slack channel and route
// auth, a scripted mock model and a stand-in for Slack's Web API. The workspace's policy is read before Eve answers
// anyone, on the web and on every channel; a Slack channel's data role is found by the channel's name.

const SIGNING = "access-eval-signing-secret"
const TEAM = "T0ACME"
const EVE = "U0EVE"
const ALICE = "U0ALICE" // owner of Alpha
const BOB = "U0BOB" // member of Alpha
const CHANNEL = "C0SUPPORT" // #support
const ALERTS = "C0ALERTS" // #alerts, where the monitoring bot posts
const MONITOR = "U0MONITOR" // the monitoring bot's user, no member of anything

type Call = { method: string; body: Record<string, unknown> }

function fakeSlack() {
  const calls: Call[] = []
  let clock = 1_800_000_000
  const profiles: Record<string, unknown> = {
    [ALICE]: { id: ALICE, profile: { email: "alice@alpha.test" } },
    [BOB]: { id: BOB, profile: { email: "bob@alpha.test" } },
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
        "auth.test": { user_id: EVE, bot_id: "B0EVE", team_id: TEAM },
        "users.info": { user: profiles[String(body.user)] ?? null },
        "chat.postMessage": { ts: `${clock++}.000100`, channel: body.channel },
        "chat.postEphemeral": { message_ts: `${clock++}.000100` },
        "chat.update": { ts: body.ts, channel: body.channel },
        "conversations.replies": { messages: [] },
        "conversations.info": {
          channel: {
            id: body.channel,
            name:
              body.channel === CHANNEL
                ? "support"
                : body.channel === ALERTS
                  ? "alerts"
                  : "general",
            is_channel: true,
          },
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
let bob: Person
let alpha: string
let events = 0

async function toEve(body: string, type = "application/json") {
  const now = String(Math.floor(Date.now() / 1000))
  const signature = `v0=${createHmac("sha256", SIGNING).update(`v0:${now}:${body}`).digest("hex")}`
  const response = await fetch(`${agent.base}/eve/v1/slack`, {
    method: "POST",
    headers: {
      "content-type": type,
      "x-slack-request-timestamp": now,
      "x-slack-signature": signature,
    },
    body,
  })
  expect(response.status).toBeLessThan(300)
}

/** A message in #alerts that mentions nobody, as the monitoring bot posts it. */
async function alert(text: string) {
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
        type: "message",
        channel_type: "channel",
        user: MONITOR,
        team: TEAM,
        text,
        ts,
        channel: ALERTS,
        event_ts: ts,
      },
    })
  )
  return ts
}

/** Every button of a posted message, nested or not. */
function buttonsOf(body: Record<string, unknown>) {
  const blocks =
    typeof body.blocks === "string" ? JSON.parse(body.blocks) : body.blocks
  const found: { action_id: string; value?: string; block_id?: string }[] = []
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

/** A click on an approval button, as `user`, in #alerts. */
async function click(
  user: string,
  message: { ts: string; thread: string },
  button: { action_id: string; value?: string; block_id?: string }
) {
  const payload = {
    type: "block_actions",
    team: { id: TEAM },
    user: { id: user, username: user, team_id: TEAM },
    api_app_id: "A0EVE",
    channel: { id: ALERTS },
    container: {
      type: "message",
      message_ts: message.ts,
      channel_id: ALERTS,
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

async function mention(user: string, text: string) {
  events += 1
  const ts = `1700000${String(events).padStart(3, "0")}.000100`
  const body = JSON.stringify({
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
  })
  await toEve(body)
  return ts
}

const replies = (thread: string) =>
  slack.calls.filter(
    (call) =>
      (call.method === "chat.postMessage" || call.method === "chat.update") &&
      String(call.body.thread_ts ?? "") === thread
  )

async function replyCall(thread: string, needle: string, timeout = 30_000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const found = replies(thread).find((call) =>
      JSON.stringify(call.body).includes(needle)
    )
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(
        `nothing with ${needle}:\n${replies(thread)
          .map((c) => JSON.stringify(c.body))
          .join("\n")}\n${agent.log().slice(-2000)}`
      )
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

const reply = async (thread: string, needle: string) =>
  JSON.stringify((await replyCall(thread, needle)).body)

async function silent(thread: string, ms = 6_000) {
  await new Promise((resolve) => setTimeout(resolve, ms))
  return replies(thread).filter((call) =>
    /echo|may read|Investigating|Disk full/.test(JSON.stringify(call.body))
  )
}

beforeAll(async () => {
  slack = fakeSlack()
  const apiBase = await slack.start()
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  bob = await people.signIn("bob@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  await people.addMember(alpha, bob)
  await people.setActive(bob, alpha)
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
    name: "access-eval",
    fixture: new URL("./access-agent.ts", import.meta.url),
    tools: new URL("./access-tools/", import.meta.url),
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

describe("who can use Eve (H8)", () => {
  it("answers a member on Slack by default, with their level on the principal", async () => {
    const thread = await mention(BOB, "ACCESS")
    expect(await reply(thread, "may read")).toContain(
      '\\"level\\":\\"approve\\"'
    )
    // The conversation is Bob's, on Slack, with its first words and its usage (B17, B4). Its row is written when the
    // turn starts and its usage when the turn ends: wait for both.
    const deadline = Date.now() + 10_000
    let found: Awaited<ReturnType<typeof listChats>>[number] | undefined
    while (!found?.tokens && Date.now() < deadline) {
      found = (
        await listChats(
          database.db,
          { organizationId: alpha, userId: bob.userId },
          "slack"
        )
      )[0]
      if (!found?.tokens)
        await new Promise((resolve) => setTimeout(resolve, 200))
    }
    expect(found).toMatchObject({ channel: "slack", messages: 1 })
    expect(found!.title).toContain("ACCESS")
    expect(found!.tokens).toBeGreaterThan(0)
  }, 60_000)

  it("stays silent on a channel set to answer nobody, and answers again once it is back", async () => {
    await setChannelAccess(database.db, alpha, alice.userId, "slack", "nobody")
    const thread = await mention(BOB, "hello")
    expect(await silent(thread)).toEqual([])
    await setChannelAccess(database.db, alpha, alice.userId, "slack", "members")
    const again = await mention(BOB, "hello again")
    await reply(again, "echo")
  }, 60_000)

  it("does not answer a person set to none, on Slack or on the web, and never stops an owner", async () => {
    await setPersonAccess(database.db, alpha, alice.userId, bob.userId, "none")
    const thread = await mention(BOB, "hello from bob")
    expect(await silent(thread)).toEqual([])
    const web = await asCaller(agent.base, bob.cookie).post("/session", {
      message: "hi",
    })
    expect(web.status).toBe(401)
    const owner = await asCaller(agent.base, alice.cookie).post("/session", {
      message: "hi",
    })
    expect(owner.status).toBeLessThan(300)
  }, 60_000)

  it("puts ask on the principal for someone who may ask but not approve", async () => {
    await setPersonAccess(database.db, alpha, alice.userId, bob.userId, "ask")
    const thread = await mention(BOB, "ACCESS")
    expect(await reply(thread, "may read")).toContain('\\"level\\":\\"ask\\"')
  }, 60_000)
})

describe("what Eve reads in a channel (H12)", () => {
  it("is nothing without a role for the channel, and the channel's role once it has one, by its name", async () => {
    const before = await mention(ALICE, "ACCESS")
    expect(await reply(before, "may read")).toContain(
      '\\"documents\\":\\"none\\"'
    )
    await addDataRole(database.db, alpha, alice.userId, {
      kind: "channel",
      subject: "#support",
      role: "Support",
      access: { documents: "read", wiki: "read" },
    })
    const after = await mention(ALICE, "ACCESS")
    const text = await reply(after, "may read")
    expect(text).toContain('\\"documents\\":\\"read\\"')
    expect(text).toContain('\\"tasks\\":\\"none\\"')
  }, 60_000)
})

describe("watched channels (H10)", () => {
  it("read nothing while the Watches module is off or the channel is read only", async () => {
    const off = await alert("ALERT disk 95% on db-1")
    expect(await silent(off)).toEqual([])
    await setModule(database.db, alpha, alice.userId, "watches", true)
    await watchChannel(database.db, alpha, alice.userId, {
      name: "#alerts",
      purpose: "Production alerts",
    })
    const readOnly = await alert("ALERT disk 96% on db-1")
    expect(await silent(readOnly)).toEqual([])
  }, 60_000)

  it("answer an alert in its thread with the runbook when set to auto reply", async () => {
    const [channel] = await listWatched()
    await setWatchMode(database.db, alpha, channel!.id, "reply")
    const thread = await alert("ALERT disk 97% on db-1")
    const text = await reply(thread, "Investigating")
    expect(text).toContain("ALERT disk 97% on db-1")
  }, 60_000)

  it("hold a drafted reply until a person of the workspace who may approve says yes", async () => {
    const [channel] = await listWatched()
    await setWatchMode(database.db, alpha, channel!.id, "draft")
    const thread = await alert("ALERT disk 98% on db-1")
    const card = await replyCall(thread, "eve_input:")
    expect(JSON.stringify(card.body)).toContain(
      "Post this reply in the thread?"
    )
    const posted = () =>
      replies(thread).filter(
        (call) =>
          call.body.markdown_text === "Disk full on db-1, cleaning logs."
      )
    expect(posted()).toEqual([])
    const approve = buttonsOf(card.body).find(
      (button) =>
        button.action_id.startsWith("eve_input:") && button.value === "approve"
    )
    expect(approve).toBeTruthy()
    // Bob may only ask (set above): his yes does not let the reply out.
    await click(BOB, { ts: String(card.body.ts ?? ""), thread }, approve!)
    await new Promise((resolve) => setTimeout(resolve, 3_000))
    expect(posted()).toEqual([])
    await click(ALICE, { ts: String(card.body.ts ?? ""), thread }, approve!)
    const deadline = Date.now() + 30_000
    while (posted().length === 0 && Date.now() < deadline)
      await new Promise((resolve) => setTimeout(resolve, 200))
    expect(posted()).toHaveLength(1)
  }, 90_000)
})

async function listWatched() {
  const { listWatchedChannels } = await import("@eve-super-agent/db")
  return listWatchedChannels(database.db, alpha)
}
