import { createHmac } from "node:crypto"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import {
  addDataRole,
  addDocument,
  createPage,
  getPage,
  indexDocument,
  listProposals,
  saveTenantSettings,
  schema,
  setAccess,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// The combinations of the super template (M-12, PRD "Combinations that must work"): each one on a channel that is not
// Slack, with the real agent (channels, auth, memory, tools) and a scripted model, so nothing is spent. A stand-in for
// Twilio's API records the texts Eve sends. Each test checks the combination's own rule, not only that it answers.

const TWILIO_TOKEN = "combinations-eval-twilio-token"
const ALPHA_NUMBER = "+15550201"
const BETA_NUMBER = "+15550202"
const ALICE_PHONE = "+15550110" // proved for Alice's number
const DAVE_PHONE = "+15550111" // proved for Dave's number, Alpha too
const BOB_PHONE = "+15550112" // proved for Bob's number, Beta
const DAVE_NUMBER = "+15550203"

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let twilio: ReturnType<typeof fakeTwilio>
let alice: Person // owner of Alpha
let dave: Person // member of Alpha
let bob: Person // owner of Beta
let alpha: string
let beta: string
let sent = 0

/** A stand-in for Twilio's Messages API: keeps every text Eve sends. */
function fakeTwilio() {
  const texts: { to: string; body: string }[] = []
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      if (/\/Messages\.json$/.test(request.url ?? "")) {
        const form = new URLSearchParams(raw)
        texts.push({ to: form.get("To") ?? "", body: form.get("Body") ?? "" })
      }
      response.setHeader("content-type", "application/json")
      response.end(
        JSON.stringify({ sid: `SM${texts.length}`, status: "queued" })
      )
    })
  })
  return {
    texts,
    async start() {
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve)
      )
      return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    },
    stop: () => new Promise((resolve) => server.close(resolve)),
  }
}

/** A text to `to` from `from`, signed as Twilio signs it. */
async function text(from: string, to: string, body: string) {
  sent += 1
  const params = {
    AccountSid: "AC0test",
    Body: body,
    From: from,
    MessageSid: `SMin${sent}`,
    NumMedia: "0",
    To: to,
  }
  const url = `${agent.base}/eve/v1/twilio/messages`
  const signed =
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
        .update(signed)
        .digest("base64"),
    },
    body: new URLSearchParams(params).toString(),
  })
  expect(response.status, await response.clone().text()).toBeLessThan(300)
}

const textsTo = (phone: string) =>
  twilio.texts.filter((t) => t.to === phone).map((t) => t.body)

/** Waits for a text to `phone` that matches; returns it. */
async function texted(phone: string, needle: string | RegExp) {
  const deadline = Date.now() + 30_000
  for (;;) {
    const found = textsTo(phone).find((body) =>
      typeof needle === "string" ? body.includes(needle) : needle.test(body)
    )
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(
        `no text with ${String(needle)} to ${phone}:\n${textsTo(phone).join("\n")}\n${agent.log().slice(-3000)}`
      )
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

/** One message on the web chat as this person; the session's record once the turn settles. */
async function web(person: Person, message: string) {
  const client = new Client({
    baseUrl: agent.base,
    headers: { cookie: person.cookie },
  })
  const { session, delivery } = await client.sessions.create({ message })
  const result = await delivery.result()
  return { result, text: JSON.stringify(await session.snapshot()) }
}

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

beforeAll(async () => {
  twilio = fakeTwilio()
  const twilioBase = await twilio.start()
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  dave = await people.signIn("dave@alpha.test")
  bob = await people.signIn("bob@beta.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  beta = await people.createWorkspace(bob, "Beta")
  await people.addMember(alpha, dave)
  dave = await people.signIn("dave@alpha.test")
  // Each person has their own agent number with texts on, and a phone they proved with the page's code (G6, T6).
  await database.db.insert(schema.agentNumber).values([
    {
      organizationId: alpha,
      userId: alice.userId,
      number: ALPHA_NUMBER,
      texts: true,
      verifiedPhone: ALICE_PHONE,
    },
    {
      organizationId: alpha,
      userId: dave.userId,
      number: DAVE_NUMBER,
      texts: true,
      verifiedPhone: DAVE_PHONE,
    },
    {
      organizationId: beta,
      userId: bob.userId,
      number: BETA_NUMBER,
      texts: true,
      verifiedPhone: BOB_PHONE,
    },
  ])
  await database.db.insert(schema.agentContext).values([
    { organizationId: alpha, userId: alice.userId, phone: ALICE_PHONE },
    { organizationId: alpha, userId: dave.userId, phone: DAVE_PHONE },
    { organizationId: beta, userId: bob.userId, phone: BOB_PHONE },
  ])
  agent = await startAgent({
    name: "combinations-eval",
    fixture: new URL("./combinations-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: {
      TWILIO_ACCOUNT_SID: "AC0test",
      TWILIO_AUTH_TOKEN: TWILIO_TOKEN,
      TWILIO_API_BASE_URL: twilioBase,
    },
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
  await twilio?.stop()
})

describe("C-2 and C-9: one memory for the web and the person's texts", () => {
  it("remembers on the web what the person said, and recalls it in their texts, from their proved phone only", async () => {
    const saved = await web(
      alice,
      call("memory__remember", {
        text: "Alice flies to Lisbon on PELICAN-FRIDAY",
        category: "work",
      })
    )
    expect(saved.result.interactions).toEqual([])
    // The same person, by text from the phone she proved: the fact is in what Eve was given before the turn.
    await text(ALICE_PHONE, ALPHA_NUMBER, "RECALL PELICAN-FRIDAY")
    expect(await texted(ALICE_PHONE, /^remembered:/)).toContain(
      "Alice flies to Lisbon"
    )
    // A colleague in the same workspace, by text: it is Alice's fact, not the team's.
    await text(DAVE_PHONE, DAVE_NUMBER, "RECALL PELICAN-FRIDAY")
    expect(await texted(DAVE_PHONE, /^remembered:/)).toBe("remembered: nothing")
    // Another workspace's owner: nothing either.
    await text(BOB_PHONE, BETA_NUMBER, "RECALL PELICAN-FRIDAY")
    expect(await texted(BOB_PHONE, /^remembered:/)).toBe("remembered: nothing")
    // A phone nobody proved, even to Alice's number: no answer at all (scope only from a verified identity).
    await text("+15550999", ALPHA_NUMBER, "RECALL PELICAN-FRIDAY")
    await new Promise((resolve) => setTimeout(resolve, 3_000))
    expect(textsTo("+15550999")).toEqual([])
  }, 90_000)

  it("remembers by text, and the web chat recalls it", async () => {
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("memory__remember", {
        text: "Alice prefers OTTER-AISLE seats",
        category: "preferences",
      })
    )
    await texted(ALICE_PHONE, /^results:/)
    const recalled = await web(alice, "RECALL OTTER-AISLE")
    expect(recalled.text).toContain("Alice prefers OTTER-AISLE seats")
    const other = await web(bob, "RECALL OTTER-AISLE")
    expect(other.text).toContain("remembered: nothing")
  }, 90_000)
})

describe("C-13: knowledge answers with citations in every channel, filtered by who asks", () => {
  beforeAll(async () => {
    // Dave reads the workspace's documents (H12), except the one restricted to Alice.
    await addDataRole(database.db, alpha, alice.userId, {
      kind: "person",
      subject: dave.userId,
      role: "Knowledge reader",
      access: { documents: "read", wiki: "read" },
    })
    const owner = { organizationId: alpha, userId: alice.userId, role: "owner" }
    const open = await addDocument(database.db, owner, {
      title: "Travel policy",
      kind: "text",
      content: "HERON-POLICY: book trains under four hours.",
    })
    const restricted = await addDocument(database.db, owner, {
      title: "Board pay",
      kind: "text",
      content: "HERON-SECRET: the board is paid quarterly.",
      visibility: "restricted",
    })
    await setAccess(
      database.db,
      owner,
      { documentId: restricted.id },
      { visibility: "restricted", userIds: [alice.userId] }
    )
    const other = await addDocument(
      database.db,
      { organizationId: beta, userId: bob.userId, role: "owner" },
      {
        title: "Beta handbook",
        kind: "text",
        content: "HERON-BETA: Beta works remote.",
      }
    )
    for (const [org, id] of [
      [alpha, open.id],
      [alpha, restricted.id],
      [beta, other.id],
    ] as const)
      expect(await indexDocument(database.db, org, id, null)).toMatchObject({
        ok: true,
      })
  }, 60_000)

  const ask = call("search_knowledge", { question: "heron" })

  it("cites the same documents by text as on the web, for the person who asks", async () => {
    const onWeb = await web(alice, ask)
    expect(onWeb.text).toContain("HERON-POLICY")
    expect(onWeb.text).toContain("HERON-SECRET")
    expect(onWeb.text).toContain("/knowledge/documents/")
    expect(onWeb.text).not.toContain("HERON-BETA")
    await text(ALICE_PHONE, ALPHA_NUMBER, ask)
    // By text the passages come numbered, each with its document and version, as the reply cites them.
    const byText = await texted(ALICE_PHONE, /^results:.*HERON/)
    expect(byText).toContain("[1] Travel policy, version 1")
    expect(byText).toContain("HERON-POLICY")
    expect(byText).toContain("HERON-SECRET")
    expect(byText).not.toContain("HERON-BETA")
  }, 90_000)

  it("leaves out by text what the asker may not open", async () => {
    await text(DAVE_PHONE, DAVE_NUMBER, ask)
    const byText = await texted(DAVE_PHONE, /^results:.*HERON/)
    expect(byText).toContain("HERON-POLICY")
    expect(byText).not.toContain("HERON-SECRET")
    expect(byText).not.toContain("HERON-BETA")
    await text(BOB_PHONE, BETA_NUMBER, ask)
    const asBob = await texted(BOB_PHONE, /^results:.*HERON/)
    expect(asBob).toContain("HERON-BETA")
    expect(asBob).not.toContain("HERON-POLICY")
  }, 90_000)
})

describe("C-10: each workspace's own tools on every channel", () => {
  it("offers by text only the tools the workspace keeps on, and the other workspace keeps its own", async () => {
    await saveTenantSettings(database.db, beta, bob.userId, {
      disabledTools: ["search_knowledge"],
    })
    await text(BOB_PHONE, BETA_NUMBER, "TOOLS")
    const betaTools = await texted(BOB_PHONE, /^tools:/)
    expect(betaTools.split(/[:,]/).map((s) => s.trim())).not.toContain(
      "search_knowledge"
    )
    await text(ALICE_PHONE, ALPHA_NUMBER, "TOOLS")
    const alphaTools = await texted(ALICE_PHONE, /^tools:/)
    expect(alphaTools.split(/[:,]/).map((s) => s.trim())).toContain(
      "search_knowledge"
    )
    // The web chat follows the same setting for the same workspace.
    const onWeb = await web(bob, "TOOLS")
    expect(onWeb.text).not.toContain("search_knowledge")
  }, 90_000)
})

describe("C-15 and C-16: the wiki read by text, its edits only after a yes on the web", () => {
  const owner = () => ({
    organizationId: alpha,
    userId: alice.userId,
    role: "owner",
  })
  let runbook: string

  beforeAll(async () => {
    runbook = (
      await createPage(database.db, owner(), {
        title: "Payments down",
        body: "KESTREL-RUNBOOK: restart the payments queue, then check the dashboard.",
      })
    ).id
  }, 60_000)

  it("reads a runbook by text, and asks on the web before proposing a change to it", async () => {
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("read_wiki_page", { page: "Payments down" })
    )
    expect(await texted(ALICE_PHONE, /^results:.*KESTREL/)).toContain(
      "restart the payments queue"
    )
    // An edit is a proposal for the reviewers, and even that waits for Alice's yes, which a text cannot give: the
    // approval goes to the web, signed in as her.
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("propose_wiki_page", {
        title: "Payments down",
        page: "Payments down",
        body: "KESTREL-RUNBOOK v2: restart the queue, page the on-call.",
      })
    )
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    expect(link).toContain("Opens in Eve on the web, signed in as you")
    expect(await listProposals(database.db, owner())).toEqual([])
    const sessionId = decodeURIComponent(/\/s\/(\S+)/.exec(link)![1]!)
    const session = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    }).sessions.attach(sessionId)
    const snapshot = JSON.stringify(await session.snapshot())
    const interactionId = /"interactionId":"([^"]+)"/.exec(snapshot)![1]!
    // Someone else's cookie cannot answer it.
    const asBob = new Client({
      baseUrl: agent.base,
      headers: { cookie: bob.cookie },
    }).sessions.attach(sessionId)
    await expect(
      asBob.respond([{ interactionId, optionId: "approve" }])
    ).rejects.toThrow()
    expect(await listProposals(database.db, owner())).toEqual([])
    const resumed = await session.respond([
      { interactionId, optionId: "approve" },
    ])
    await resumed.result()
    const proposals = await listProposals(database.db, owner())
    expect(proposals.map((p) => [p.kind, p.title])).toEqual([
      ["edit", "Payments down"],
    ])
    // The page itself is unchanged until a reviewer accepts the proposal.
    expect((await getPage(database.db, owner(), runbook))?.body).toContain(
      "restart the payments queue, then check the dashboard"
    )
  }, 90_000)
})
