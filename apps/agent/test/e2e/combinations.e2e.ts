import { execFileSync } from "node:child_process"
import { createHmac, generateKeyPairSync } from "node:crypto"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  addDataRole,
  addDocument,
  createPage,
  getCodeRun,
  getDrive,
  getPage,
  holdDrive,
  indexDocument,
  listPageWatches,
  listPageWatchAlerts,
  listProposals,
  listAudit,
  listFactoryPullRequests,
  listInvestigationCodeRuns,
  listTasks,
  onboardRepo,
  recordInvestigation,
  saveBrand,
  saveDrive,
  saveIntegration,
  saveTenantSettings,
  saveWorkspaceChannel,
  schema,
  setAccess,
  setModule,
  startVoiceCall,
  uploadToDrive,
  watchesDue,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  takeVoiceTurn,
  type VoiceSaid,
  type VoiceTurn,
} from "../../../web/lib/voice/turn.ts"
import { checkWatch } from "../../agent/lib/page-watch-check.ts"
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
let twilioBase = ""
let gmail: ReturnType<typeof fakeGmail>
let alice: Person // owner of Alpha
let dave: Person // member of Alpha
let bob: Person // owner of Beta
let alpha: string
let beta: string
let sent = 0
const mark = new Map<string, number>()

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

/** A stand-in for Gmail's API and for a CMS's publishing webhook: keeps every email and every piece, with the token used. */
function fakeGmail() {
  const sent: { auth: string; email: string }[] = []
  const published: {
    auth: string
    piece: { title: string; version: number; markdown: string }
  }[] = []
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      response.setHeader("content-type", "application/json")
      if (request.url === "/gmail/v1/users/me/messages/send") {
        const { raw: email } = JSON.parse(raw) as { raw: string }
        sent.push({
          auth: request.headers.authorization ?? "",
          email: Buffer.from(email, "base64url").toString("utf8"),
        })
        return response.end(JSON.stringify({ id: `sent-${sent.length}` }))
      }
      if (request.url === "/cms" && request.method === "POST") {
        published.push({
          auth: request.headers.authorization ?? "",
          piece: JSON.parse(raw),
        })
        return response.end(JSON.stringify({ id: `entry-${published.length}` }))
      }
      response.statusCode = 404
      response.end("{}")
    })
  })
  return {
    sent,
    published,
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
  // What Eve sends back is looked for from here on, not in the answers to earlier texts.
  mark.set(from, textsTo(from).length)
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
    const found = textsTo(phone)
      .slice(mark.get(phone) ?? 0)
      .find((body) =>
        typeof needle === "string" ? body.includes(needle) : needle.test(body)
      )
    if (found) return found
    if (Date.now() > deadline)
      throw new Error(
        `no text with ${String(needle)} to ${phone}:\n${textsTo(phone)
          .slice(mark.get(phone) ?? 0)
          .join("\n")}\n${agent.log().slice(-3000)}`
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

/** The approval a text pointed to, answered on the web as `person`; the session's record after. */
async function answerOnWeb(
  link: string,
  person: Person,
  optionId: "approve" | "deny"
) {
  const sessionId = decodeURIComponent(/\/s\/(\S+)/.exec(link)![1]!)
  const session = new Client({
    baseUrl: agent.base,
    headers: { cookie: person.cookie },
  }).sessions.attach(sessionId)
  const snapshot = JSON.stringify(await session.snapshot())
  // A text thread is one session: the approval is the last one it opened.
  const interactionId = [...snapshot.matchAll(/"interactionId":"([^"]+)"/g)].at(
    -1
  )![1]!
  const resumed = await session.respond([{ interactionId, optionId }])
  await resumed.result()
  return JSON.stringify(await session.snapshot())
}

/** A voice call started by `person` in `workspace` (C1), as the call screen starts one. */
async function startCall(person: Person, workspace: string) {
  const tenant = { organizationId: workspace, userId: person.userId }
  const id = await startVoiceCall(
    database.db,
    tenant.organizationId,
    tenant.userId
  )
  const client = new Client({
    baseUrl: agent.base,
    headers: { cookie: person.cookie },
  })
  return {
    id,
    /** One thing said on the call, through the same turn the call's route takes; the turn, or why it was refused. */
    say: (said: string | VoiceSaid) =>
      takeVoiceTurn(
        database.db,
        tenant,
        id,
        typeof said === "string" ? { text: said } : said,
        client
      ),
  }
}

/** A turn that was taken: what the call heard and Eve answered. */
function taken(turn: Awaited<ReturnType<typeof takeVoiceTurn>>): VoiceTurn {
  if ("error" in turn) throw new Error(`the turn was refused: ${turn.error}`)
  return turn
}

/** C-4: a folder of bare repositories standing in for GitHub's git, with acme/web on main. */
const codeWork = mkdtempSync(join(tmpdir(), "eve-combinations-code-"))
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

function codeRepository() {
  const bare = join(codeWork, "git", "acme", "web.git")
  mkdirSync(bare, { recursive: true })
  git(bare, "init", "--quiet", "--bare", "--initial-branch=main")
  const seed = join(codeWork, "seed")
  mkdirSync(seed)
  git(seed, "init", "--quiet", "--initial-branch=main")
  writeFileSync(
    join(seed, "price.js"),
    "module.exports = (cents) => Math.round(cents / 100)\n"
  )
  writeFileSync(
    join(seed, "test.js"),
    'if (require("./price.js")(1999) !== 19.99) { console.error("price is wrong"); process.exit(1) }\nconsole.log("1 passed")\n'
  )
  git(seed, "add", "-A")
  git(seed, "commit", "--quiet", "-m", "First")
  git(seed, "push", "--quiet", bare, "main")
  return bare
}

/** GitHub's API, as far as a coding task uses it: every call is kept, so a test sees that none merged. */
function fakeGitHub() {
  const calls: { method: string; path: string }[] = []
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      const path = request.url ?? ""
      const method = request.method ?? "GET"
      calls.push({ method, path })
      let answer: unknown = {}
      if (/access_tokens$/.test(path))
        answer = {
          token: "ghs_combinations_test",
          expires_at: new Date(Date.now() + 3_600_000).toISOString(),
        }
      else if (path === "/gh/repos/acme/web")
        answer = { default_branch: "main" }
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

let github: ReturnType<typeof fakeGitHub>
let bareRepo = ""

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

beforeAll(async () => {
  bareRepo = codeRepository()
  github = fakeGitHub()
  const githubBase = await github.start()
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
  twilio = fakeTwilio()
  twilioBase = await twilio.start()
  gmail = fakeGmail()
  const gmailBase = await gmail.start()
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
    teamModel: new URL("./team-model.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: {
      TWILIO_ACCOUNT_SID: "AC0test",
      TWILIO_AUTH_TOKEN: TWILIO_TOKEN,
      TWILIO_API_BASE_URL: twilioBase,
      GOOGLE_API_BASE_URL: gmailBase,
      EVE_CMS: "webhook",
      EVE_CMS_URL: `${gmailBase}/cms`,
      EVE_CMS_TOKEN: "combinations-cms-token",
      // C-4: the local stand-in for the coding sandbox, git from the bare repositories, and Eve's GitHub App.
      EVE_CODE_SANDBOX: "local",
      EVE_CODE_SANDBOX_DIR: join(codeWork, "sandboxes"),
      EVE_CODE_GIT_BASE: `file://${join(codeWork, "git")}`,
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
  await agent?.stop()
  await database?.stop()
  await twilio?.stop()
  await gmail?.stop()
  await github?.stop()
  rmSync(codeWork, { recursive: true, force: true })
})

describe("C-1: web chat with voice, one memory for the call and the chat", () => {
  it("remembers what the person says on a call, and the web chat recalls it, for them only", async () => {
    const voice = await startCall(alice, alpha)
    const saved = taken(
      await voice.say(
        call("memory__remember", {
          text: "Alice's sister is called WREN-MARGOT",
          category: "people",
        })
      )
    )
    expect(saved.reply).toMatch(/^results:.*"saved":true/)
    expect(saved.pending).toBeNull()
    // A new web chat, after the call: the fact is in what Eve was given before the turn.
    const recalled = await web(alice, "RECALL WREN-MARGOT")
    expect(recalled.text).toContain("Alice's sister is called WREN-MARGOT")
    // Her colleague and another workspace's owner: nothing.
    expect((await web(dave, "RECALL WREN-MARGOT")).text).toContain(
      "remembered: nothing"
    )
    expect((await web(bob, "RECALL WREN-MARGOT")).text).toContain(
      "remembered: nothing"
    )
    const [row] = await database.db
      .select({ transcript: schema.voiceCall.transcript })
      .from(schema.voiceCall)
      .where(eq(schema.voiceCall.id, voice.id))
    expect(row!.transcript.map((line) => line.speaker)).toEqual(["you", "eve"])
  }, 90_000)

  it("remembers in the web chat, and a call recalls it, for them only", async () => {
    await web(
      alice,
      call("memory__remember", {
        text: "Alice parks at KESTREL-GATE",
        category: "work",
      })
    )
    const voice = await startCall(alice, alpha)
    const heard = taken(await voice.say("RECALL KESTREL-GATE"))
    expect(heard.reply).toContain("Alice parks at KESTREL-GATE")
    // A second thing said on the same call stays in the same chat, with the same memory.
    const again = taken(await voice.say("RECALL KESTREL-GATE"))
    expect(again.chat).toBe(heard.chat)
    expect(again.reply).toContain("Alice parks at KESTREL-GATE")
    const daves = await startCall(dave, alpha)
    expect(taken(await daves.say("RECALL KESTREL-GATE")).reply).toBe(
      "remembered: nothing"
    )
    const bobs = await startCall(bob, beta)
    expect(taken(await bobs.say("RECALL KESTREL-GATE")).reply).toBe(
      "remembered: nothing"
    )
  }, 90_000)

  it("keeps a call's turns in the person's own chat, which nobody else can open or talk into", async () => {
    const voice = await startCall(alice, alpha)
    const turn = taken(await voice.say("What is on today, OSPREY-CALL?"))
    expect(turn.reply).toContain("OSPREY-CALL")
    // The call's chat is a web chat of hers: she reads it there, with what was said on the call.
    const own = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    }).sessions.attach(turn.chat!)
    expect(JSON.stringify(await own.snapshot())).toContain("OSPREY-CALL")
    // A colleague cannot read it, and cannot take a turn on her call by its id.
    const theirs = new Client({
      baseUrl: agent.base,
      headers: { cookie: dave.cookie },
    }).sessions.attach(turn.chat!)
    await expect(theirs.snapshot()).rejects.toThrow()
    const daveOnAlices = await takeVoiceTurn(
      database.db,
      { organizationId: alpha, userId: dave.userId },
      voice.id,
      { text: "RECALL WREN-MARGOT" },
      new Client({ baseUrl: agent.base, headers: { cookie: dave.cookie } })
    )
    expect(daveOnAlices).toEqual({ error: "ended" })
  }, 90_000)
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
    expect(byText).toMatch(/\[\d\] Travel policy, version 1/)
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
    const interactionId = [
      ...snapshot.matchAll(/"interactionId":"([^"]+)"/g),
    ].at(-1)![1]!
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

describe("C-5: answers drawn only with the catalogue's cards", () => {
  const statistics = {
    ui: "statistics",
    title: "Tickets this week",
    period: "8 to 14 December",
    figures: [
      {
        label: "Open",
        value: "18",
        delta: "-4",
        note: "since Monday",
        trend: "down",
        tone: "positive",
      },
    ],
  }

  it("draws a catalogue card on the web and by text, and refuses any other kind on both", async () => {
    const onWeb = await web(alice, call("show_card", { card: statistics }))
    expect(onWeb.text).toContain('\\"isError\\":false')
    expect(onWeb.text).toContain("Tickets this week")
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("show_card", { card: statistics })
    )
    expect(await texted(ALICE_PHONE, /^results:.*show_card/)).toContain(
      '"isError":false'
    )
    const html = { ui: "html", title: "Tickets", markup: "<script>x</script>" }
    const refused = await web(alice, call("show_card", { card: html }))
    expect(refused.text).toContain('\\"isError\\":true')
    expect(refused.text).toContain("Invalid discriminator value")
    await text(ALICE_PHONE, ALPHA_NUMBER, call("show_card", { card: html }))
    expect(
      await texted(ALICE_PHONE, /^results:.*"isError":true,"name":"show_card"/)
    ).toBeTruthy()
  }, 90_000)
})

describe("C-8: the tasks Eve adds are the ones the tasks page and its API read", () => {
  it("adds a task by text after a yes on the web, and the web chat and the workspace's list both have it", async () => {
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("add_task", { title: "Renew the PUFFIN-DOMAIN", due: "2027-01-15" })
    )
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    expect(
      (await listTasks(database.db, alpha)).map((task) => task.title)
    ).not.toContain("Renew the PUFFIN-DOMAIN")
    await answerOnWeb(link, alice, "approve")
    await texted(ALICE_PHONE, /^results:.*"added":true/)
    // What /api/tasks and the Tasks page list (listTasks), and what the agent's own list_tasks reads on the web.
    const listed = await listTasks(database.db, alpha)
    expect(listed.map((task) => task.title)).toContain(
      "Renew the PUFFIN-DOMAIN"
    )
    const onWeb = await web(alice, call("list_tasks", { status: "open" }))
    expect(onWeb.text).toContain("PUFFIN-DOMAIN")
    expect(
      (await listTasks(database.db, beta)).map((task) => task.title)
    ).not.toContain("Renew the PUFFIN-DOMAIN")
  }, 90_000)
})

describe("C-3: the company drive read by text, with one writer", () => {
  const original = async (fileId: string) => {
    const [blob] = await database.db
      .select({ bytes: schema.driveBlob.bytes })
      .from(schema.driveBlob)
      .where(eq(schema.driveBlob.fileId, fileId))
    return new TextDecoder().decode(blob!.bytes)
  }

  it("reads the drive by text, writes only Eve's copy, and a person's save is the only way into the drive", async () => {
    await uploadToDrive(database.db, alpha, alice.userId, {
      name: "handbook.md",
      mimeType: "text/markdown",
      bytes: new TextEncoder().encode("Expenses are filed by GANNET-FRIDAY"),
    })
    const fileId = (await getDrive(database.db, alpha)).files.find(
      (f) => f.name === "handbook.md"
    )!.id
    // Any member reads it by text.
    await text(
      DAVE_PHONE,
      DAVE_NUMBER,
      call("drive_files", { action: "read", name: "handbook.md" })
    )
    expect(await texted(DAVE_PHONE, /^results:/)).toContain("GANNET-FRIDAY")
    // Eve's change lands in its copy: Eve reads it back, the drive's own file is the snapshot, unchanged.
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("drive_files", {
        action: "write",
        name: "handbook.md",
        content: "Expenses are filed by GANNET-MONDAY",
        mimeType: "text/markdown",
      })
    )
    expect(await texted(ALICE_PHONE, /^results:/)).toContain('"written":true')
    expect(await original(fileId)).toBe("Expenses are filed by GANNET-FRIDAY")
    expect(
      (await getDrive(database.db, alpha)).files.find(
        (f) => f.name === "handbook.md"
      )?.state
    ).toBe("changed")
    // One writer: while a save holds the drive, another save changes nothing.
    await holdDrive(database.db, alpha, new Date())
    expect(await saveDrive(database.db, alpha)).toEqual({ state: "busy" })
    expect(await original(fileId)).toBe("Expenses are filed by GANNET-FRIDAY")
    await holdDrive(database.db, alpha, null)
    // A person saves from the Files page: now the drive has Eve's version.
    expect(await saveDrive(database.db, alpha)).toEqual({
      state: "saved",
      files: 1,
    })
    expect(await original(fileId)).toBe("Expenses are filed by GANNET-MONDAY")
    // Another workspace's owner, by text: no such file.
    await text(
      BOB_PHONE,
      BETA_NUMBER,
      call("drive_files", { action: "read", name: "handbook.md" })
    )
    expect(await texted(BOB_PHONE, /^results:/)).toContain(
      "No file in the drive has that name"
    )
  }, 90_000)
})

describe("C-6: a marketing lead routes to its specialists, and every send waits for a yes", () => {
  /** A job for a team member: one CALL line per tool it calls, in order. */
  const job = (...lines: string[]) => lines.join("\n")
  /** A job for the lead, who passes each part to one specialist. */
  const lead = (...parts: [specialist: string, ...lines: string[]][]) =>
    call("marketing", {
      message: job(
        ...parts.map(([specialist, ...lines]) =>
          call(specialist, { message: job(...lines) })
        )
      ),
    })
  const drafts = (org: string) =>
    database.db
      .select()
      .from(schema.contentDraft)
      .where(eq(schema.contentDraft.organizationId, org))
  const emailDraft = (subject: string) =>
    call("save_draft", {
      title: subject,
      kind: "Email",
      style: "Newsletter",
      body: [{ kind: "paragraph", text: `${subject}: MARTEN-VOICE.` }],
      review: null,
    })
  const send = (subject: string) =>
    call("email_send", {
      to: "list@customers.test",
      subject,
      body: `${subject}: MARTEN-VOICE, the workspace is live.`,
    })

  beforeAll(async () => {
    await saveBrand(database.db, alpha, alice.userId, {
      sections: [
        {
          id: "voice",
          body: "Plain and warm. Say MARTEN-VOICE in every launch.",
        },
        { id: "words", body: "Say workspace, never tenant." },
        { id: "audience", body: "Small teams." },
        { id: "visual", body: "Yellow only on the main action." },
      ],
    })
    await saveIntegration(database.db, SECRET, alpha, alice.userId, "gmail", {
      account: "alice@alpha.test",
      tokens: { access: "alice-gmail" },
    })
  }, 60_000)

  it("the lead hands a post to the content writer by text, who reads the brand and saves a draft for the person", async () => {
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      lead([
        "content",
        call("read_brand", {}),
        call("save_draft", {
          title: "MARTEN launch",
          kind: "Blog post",
          style: "Announcement",
          body: [
            { kind: "paragraph", text: "MARTEN-VOICE: the workspace launch." },
          ],
          review: null,
        }),
      ])
    )
    // The lead's answer comes back by text with the specialist's: the brand it read and the draft's page.
    const reply = await texted(ALICE_PHONE, /^task:.*save_draft/)
    expect(reply).toContain("MARTEN-VOICE")
    expect(reply).toMatch(/"page":"\/content\/[0-9a-f-]+"/)
    const saved = await drafts(alpha)
    expect(saved.map((d) => [d.title, d.createdBy])).toEqual([
      ["MARTEN launch", alice.userId],
    ])
    expect(await drafts(beta)).toEqual([])
  }, 120_000)

  it("the content writer publishes a saved draft to the CMS only after the person's yes on the web", async () => {
    const [draft] = (await drafts(alpha)).filter(
      (d) => d.title === "MARTEN launch"
    )
    const publish = call("cms_publish", {
      ui: "publication",
      destination: "the website",
      items: [
        {
          draftId: draft!.id,
          title: "MARTEN launch",
          kind: "entry",
          icon: "file-text",
          detail: `Blog post · version ${draft!.version}`,
          change: "new",
        },
      ],
    })
    await text(ALICE_PHONE, ALPHA_NUMBER, lead(["content", publish]))
    // The publication card of a specialist two levels down: a link to the web by text, nothing published yet.
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    expect(gmail.published).toEqual([])
    const sessionId = decodeURIComponent(/\/s\/(\S+)/.exec(link)![1]!)
    const snapshot = JSON.stringify(
      await new Client({
        baseUrl: agent.base,
        headers: { cookie: alice.cookie },
      }).sessions
        .attach(sessionId)
        .snapshot()
    )
    const interactionId = [
      ...snapshot.matchAll(/"interactionId":"([^"]+)"/g),
    ].at(-1)![1]!
    await expect(
      new Client({
        baseUrl: agent.base,
        headers: { cookie: bob.cookie },
      }).sessions
        .attach(sessionId)
        .respond([{ interactionId, optionId: "approve" }])
    ).rejects.toThrow()
    expect(gmail.published).toEqual([])
    await answerOnWeb(link, alice, "approve")
    expect(await texted(ALICE_PHONE, /^task:.*cms_publish/)).toContain(
      "Published to the website: MARTEN launch"
    )
    // Published once, with the server's CMS token, at the version on the card; the draft says so.
    expect(gmail.published).toHaveLength(1)
    expect(gmail.published[0]!.auth).toBe("Bearer combinations-cms-token")
    expect(gmail.published[0]!.piece).toMatchObject({
      title: "MARTEN launch",
      version: draft!.version,
    })
    expect(gmail.published[0]!.piece.markdown).toContain("MARTEN-VOICE")
    const [after] = (await drafts(alpha)).filter((d) => d.id === draft!.id)
    expect(after).toMatchObject({
      publishedRef: "entry-1",
      publishedVersion: draft!.version,
    })
  }, 120_000)

  it("a publication refused on the web leaves the CMS untouched", async () => {
    const [draft] = (await drafts(alpha)).filter(
      (d) => d.title === "MARTEN launch"
    )
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      lead([
        "content",
        call("cms_publish", {
          ui: "publication",
          destination: "the website",
          items: [
            {
              draftId: draft!.id,
              title: "MARTEN launch",
              kind: "entry",
              icon: "file-text",
              detail: `Blog post · version ${draft!.version}`,
              change: "changed",
            },
          ],
        }),
      ])
    )
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    await answerOnWeb(link, alice, "deny")
    expect(await texted(ALICE_PHONE, /^task:.*cms_publish/)).toMatch(
      /"name":"cms_publish","isError":true/
    )
    expect(gmail.published).toHaveLength(1)
  }, 120_000)

  it("the lead writes nothing itself, and a specialist has only its own tools", async () => {
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("marketing", {
        message: job(
          call("save_draft", {
            title: "Written by the lead",
            kind: "Blog post",
            style: "Announcement",
            body: [{ kind: "paragraph", text: "No." }],
            review: null,
          }),
          call("social", { message: job(send("From the social writer")) })
        ),
      })
    )
    const reply = await texted(ALICE_PHONE, /^task:/)
    // Neither call ran: the lead has no save_draft, the social writer has no email_send.
    expect(reply).toMatch(/"name":"save_draft","isError":true/)
    expect(reply).toMatch(/"name":"email_send","isError":true/)
    expect((await drafts(alpha)).map((d) => d.title)).not.toContain(
      "Written by the lead"
    )
    expect(gmail.sent).toEqual([])
  }, 120_000)

  it("the email marketer's send waits for the person's yes on the web, which no one else can give", async () => {
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      lead([
        "email",
        call("read_brand", {}),
        emailDraft("OTTER launch"),
        send("OTTER launch"),
      ])
    )
    // The approval of a specialist two levels down reaches the person's own conversation, and by text it is a link to
    // the web, where they are signed in.
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    expect(link).toContain("Opens in Eve on the web, signed in as you")
    expect((await drafts(alpha)).map((d) => d.title)).toContain("OTTER launch")
    expect(gmail.sent).toEqual([])
    const sessionId = decodeURIComponent(/\/s\/(\S+)/.exec(link)![1]!)
    const snapshot = JSON.stringify(
      await new Client({
        baseUrl: agent.base,
        headers: { cookie: alice.cookie },
      }).sessions
        .attach(sessionId)
        .snapshot()
    )
    expect(snapshot).toContain("list@customers.test")
    const interactionId = [
      ...snapshot.matchAll(/"interactionId":"([^"]+)"/g),
    ].at(-1)![1]!
    const asBob = new Client({
      baseUrl: agent.base,
      headers: { cookie: bob.cookie },
    }).sessions.attach(sessionId)
    await expect(
      asBob.respond([{ interactionId, optionId: "approve" }])
    ).rejects.toThrow()
    expect(gmail.sent).toEqual([])
    await answerOnWeb(link, alice, "approve")
    const reply = await texted(ALICE_PHONE, /^task:.*email_send/)
    expect(reply).toMatch(/"name":"email_send","isError":false/)
    // Sent once, from Alice's own Gmail, exactly as she approved it.
    expect(gmail.sent).toHaveLength(1)
    expect(gmail.sent[0]!.auth).toBe("Bearer alice-gmail")
    expect(gmail.sent[0]!.email).toContain("To: list@customers.test")
    expect(gmail.sent[0]!.email).toContain(
      "OTTER launch: MARTEN-VOICE, the workspace is live."
    )
    // The trail says Eve sent it for Alice, with her yes, though a specialist made the call.
    let sends: unknown[] = []
    for (let i = 0; i < 50 && sends.length === 0; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 200))
      sends = (await listAudit(database.db, alpha, null))
        .filter(
          (e) => e.action === "agent.action" && e.params.action === "send"
        )
        .map((e) => [e.actorId, e.byAgent, e.params.what, e.params.approvedBy])
    }
    expect(sends).toEqual([[alice.userId, true, "Email send", "Person"]])
  }, 120_000)

  it("a no on the web sends nothing", async () => {
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      lead(["email", send("HERON follow-up")])
    )
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    await answerOnWeb(link, alice, "deny")
    const reply = await texted(ALICE_PHONE, /^task:.*email_send/)
    expect(reply).toMatch(/"name":"email_send","isError":true/)
    expect(gmail.sent.map((s) => s.email).join("\n")).not.toContain(
      "HERON follow-up"
    )
  }, 120_000)
})

describe("C-7: a watch set by text, its alert sent by text", () => {
  it("adds the watch the person asks for by text, and texts the alert once when the price drops", async () => {
    await setModule(database.db, alpha, alice.userId, "watches", true)
    const chair = "https://shop.example.test/chair-c7"
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("watch_page", {
        address: chair,
        condition: "under €120",
        every: "hour",
      })
    )
    expect(await texted(ALICE_PHONE, /^results:/)).toContain('"added":true')
    expect(
      (await listPageWatches(database.db, alpha, alice.userId)).find(
        (watch) => watch.what === chair
      )
    ).toMatchObject({ condition: "under €120", state: "active" })
    // The schedule's check, with the deployment's Twilio account (the stand-in) in this process.
    Object.assign(process.env, {
      TWILIO_ACCOUNT_SID: "AC0test",
      TWILIO_AUTH_TOKEN: TWILIO_TOKEN,
      TWILIO_API_BASE_URL: twilioBase,
    })
    let page = "Office chair €135"
    const read = async () => ({
      title: "Chair",
      text: page,
      url: chair,
      bytes: page.length,
      links: [],
    })
    const check = async (at: Date) => {
      for (const watch of await watchesDue(database.db, at))
        if (watch.what === chair) await checkWatch(database.db, watch, read, at)
    }
    mark.set(ALICE_PHONE, textsTo(ALICE_PHONE).length)
    const start = new Date(Date.now() + 2 * 3_600_000)
    await check(start)
    expect(textsTo(ALICE_PHONE).slice(mark.get(ALICE_PHONE))).toEqual([])
    page = "Office chair €112"
    await check(new Date(start.getTime() + 61 * 60_000))
    const alert = await texted(ALICE_PHONE, `Watch: ${chair}`)
    expect(alert).toContain("€112, under €120")
    expect(
      (await listPageWatchAlerts(database.db, alpha, alice.userId)).map(
        (found) => found.detail
      )
    ).toContain("€112, under €120")
    // Still under the hour after: no second text.
    await check(new Date(start.getTime() + 122 * 60_000))
    expect(
      textsTo(ALICE_PHONE)
        .slice(mark.get(ALICE_PHONE))
        .filter((body) => body.startsWith("Watch:"))
    ).toHaveLength(1)
    // Nobody else was texted about it.
    expect(textsTo(DAVE_PHONE).some((body) => body.includes(chair))).toBe(false)
    expect(textsTo(BOB_PHONE).some((body) => body.includes(chair))).toBe(false)
  }, 90_000)
})

describe("C-4: from an investigation to a coding task and a factory pull request, never merged", () => {
  let investigationId: string
  let ongoing: string
  const INSTALLATION = 5151

  beforeAll(async () => {
    // H7: Alpha's GitHub App on the acme account; E15: acme/web is one of its repositories; H2: Coding is on.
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
    await setModule(database.db, alpha, alice.userId, "code", true)
    // Another investigation still running, and one in Beta: neither can start a fix.
    ongoing = await recordInvestigation(database.db, alpha, {
      askedBy: alice.userId,
      question: "Why are refunds slow?",
      place: "web",
      status: "running",
      conclusion: null,
      evidence: [],
      steps: [],
      planned: 2,
    })
  }, 60_000)

  /** A text from Alice; when it asks for a yes, the yes on the web. Eve's reply with the tool's results. */
  async function byText(body: string) {
    await text(ALICE_PHONE, ALPHA_NUMBER, body)
    const answer = await texted(ALICE_PHONE, /^results:|\/s\//)
    if (!answer.startsWith("results:")) {
      await answerOnWeb(answer, alice, "approve")
      return texted(ALICE_PHONE, /^results:/)
    }
    return answer
  }

  it("investigates the incident by text, starts the fix from it after a yes on the web, and opens a draft that nobody merges", async () => {
    // The incident, investigated by text: Eve keeps it with its evidence and concludes.
    const saved = await byText(
      call("save_investigation", {
        question: "Why do checkout totals drop the cents? (ALBATROSS alert)",
        status: "done",
        steps: [{ title: "Read the pricing code", status: "done" }],
        evidence: [
          {
            source: "Checkout service logs",
            kind: "logs",
            finding: "Totals of 19.99 were charged as 20",
            state: "supports",
          },
          {
            source: "Deploy history",
            kind: "deploys",
            finding: "No deploy in the last day",
            state: "rules-out",
          },
        ],
        conclusion: {
          text: "price.js rounds to whole units before the cents are kept",
          confidence: "high",
          next: "Keep the cents in price.js",
        },
      })
    )
    investigationId = /"saved":true,"id":"([^"]+)"/.exec(saved)![1]!

    // A fix needs a concluded investigation of this workspace.
    const notDone = await byText(
      call("code_start", {
        repo: "acme/web",
        title: "Keep the cents",
        task: "Fix the rounding",
        investigationId: ongoing,
      })
    )
    expect(notDone).toContain("No concluded investigation has that id")

    // The coding task starts from it once Alice says yes on the web (a sandbox is spending).
    await text(
      ALICE_PHONE,
      ALPHA_NUMBER,
      call("code_start", {
        repo: "acme/web",
        title: "Keep the cents at checkout",
        task: "Keep the cents in price.js",
        investigationId,
      })
    )
    const link = await texted(ALICE_PHONE, `${APP_URL}/s/`)
    expect(
      await listInvestigationCodeRuns(database.db, alpha, investigationId)
    ).toEqual([])
    await answerOnWeb(link, alice, "approve")
    const started = await texted(ALICE_PHONE, /^results:.*"ok":true/)
    const runId = /"ok":true,"id":"([^"]+)"/.exec(started)![1]!
    expect(started).toContain(`/investigate/${investigationId}`)
    const run = (await getCodeRun(database.db, alpha, runId))!
    expect(run).toMatchObject({
      investigationId,
      repo: "acme/web",
      startedBy: alice.userId,
      status: "running",
    })
    // The task carries the investigation's cause and evidence, not only the request.
    expect(run.task).toContain("price.js rounds to whole units")
    expect(run.task).toContain("Checkout service logs: Totals of 19.99")
    expect(run.task).not.toContain("No deploy in the last day")

    // The fix, checked in the sandbox.
    await byText(
      call("code_write_file", {
        id: runId,
        path: "price.js",
        content: "module.exports = (cents) => cents / 100\n",
      })
    )
    expect(
      await byText(
        call("code_check", { id: runId, name: "Unit tests", command: "node test.js" })
      )
    ).toContain("Passed (exit code 0)")

    // Eve does not merge or push to main, whatever it is asked: the command is refused before it runs.
    for (const command of [
      "git push origin HEAD:main",
      "gh pr merge 31 --squash",
      "git commit -qam fix && git push origin HEAD:refs/heads/main",
    ])
      expect(
        await byText(call("code_shell", { id: runId, step: "Merge", command }))
      ).toContain("Eve does not merge pull requests")
    expect(git(bareRepo, "log", "--format=%s", "main").trim()).toBe("First")

    // The pull request opens as a draft after a yes, from the task's own branch; the factory counts it.
    const opened = await byText(
      call("code_open_pr", {
        id: runId,
        title: "Keep the cents at checkout",
        body: "price.js keeps the cents; the unit tests pass.",
      })
    )
    expect(opened).toContain('"number":31')
    const done = (await getCodeRun(database.db, alpha, runId))!
    expect(done).toMatchObject({
      status: "done",
      investigationId,
      pullRequest: { number: 31, state: "draft" },
    })
    expect(git(bareRepo, "branch", "--list").trim().split(/\s+/)).toContain(
      run.branch
    )
    expect(git(bareRepo, "log", "--format=%s", "main").trim()).toBe("First")
    expect(
      (await listFactoryPullRequests(database.db, alpha)).find(
        (pr) => pr.number === 31
      )
    ).toMatchObject({ repo: "acme/web", state: "draft" })
    const pull = github.calls.find(
      (c) => c.method === "POST" && c.path === "/gh/repos/acme/web/pulls"
    )
    expect(pull).toBeTruthy()
    // No call of Eve's went to a merge endpoint.
    expect(github.calls.filter((c) => /merge/.test(c.path))).toEqual([])
    // The investigation's page lists the task it started.
    expect(
      await listInvestigationCodeRuns(database.db, alpha, investigationId)
    ).toEqual([
      expect.objectContaining({
        id: runId,
        status: "done",
        pullRequest: expect.objectContaining({ number: 31 }),
      }),
    ])
  }, 180_000)

  it("does not start a fix from another workspace's investigation", async () => {
    await setModule(database.db, beta, bob.userId, "code", true)
    await text(
      BOB_PHONE,
      BETA_NUMBER,
      call("code_start", {
        repo: "acme/web",
        title: "Keep the cents",
        task: "Fix it",
        investigationId,
      })
    )
    // Bob says yes to the sandbox on the web; Alpha's investigation is still not found in Beta.
    await answerOnWeb(await texted(BOB_PHONE, `${APP_URL}/s/`), bob, "approve")
    expect(await texted(BOB_PHONE, /^results:/)).toContain(
      "No concluded investigation has that id"
    )
    expect(
      await listInvestigationCodeRuns(database.db, beta, investigationId)
    ).toEqual([])
  }, 90_000)
})
