import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import {
  listChats,
  listIntegrations,
  saveIntegration,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// The apps a person connected (G2), end to end: the real agent with a scripted mock model and one stand-in for Google,
// GitHub and Notion. Eve uses only the caller's own tokens, only in their own chat, only for the apps they connected and
// did not turn off in this chat (B10); a send waits for the person's yes, and a refused token asks to reconnect. An app
// not connected yet is offered on a card (B7).

type Seen = { method: string; path: string; auth: string; body: string }

function fakeServices() {
  const seen: Seen[] = []
  const server: Server = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      const path = request.url ?? ""
      const auth = request.headers.authorization ?? ""
      seen.push({ method: request.method ?? "GET", path, auth, body })
      response.setHeader("content-type", "application/json")
      if (auth === "Bearer refused") {
        response.statusCode = 401
        return response.end("{}")
      }
      const send = (value: unknown) => response.end(JSON.stringify(value))
      if (path.startsWith("/gmail/v1/users/me/messages?"))
        return send({ messages: [{ id: "m1" }] })
      if (path.startsWith("/gmail/v1/users/me/messages/m1"))
        return send({
          id: "m1",
          threadId: "t1",
          snippet: "The invoice is attached",
          labelIds: ["UNREAD"],
          payload: {
            headers: [
              { name: "From", value: "Dana <dana@client.test>" },
              { name: "Subject", value: "Invoice 42" },
              { name: "Date", value: "Thu, 17 Dec 2026 10:00:00 +0100" },
            ],
          },
        })
      if (path === "/gmail/v1/users/me/messages/send")
        return send({ id: "sent-1" })
      if (path.startsWith("/search/issues"))
        return send({
          items: [
            {
              title: "Fix the login",
              number: 7,
              html_url: "https://github.test/acme/app/pull/7",
              repository_url: "https://api.github.test/repos/acme/app",
              pull_request: {},
            },
          ],
        })
      response.statusCode = 404
      send({ error: "not found" })
    })
  })
  return {
    seen,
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
let services: ReturnType<typeof fakeServices>
let alice: Person // owner of Alpha: Gmail and GitHub connected
let carol: Person // member of Alpha: nothing connected
let alpha: string

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

async function chat(
  person: Person,
  message: string,
  clientContext?: Record<string, unknown>
) {
  const client = new Client({
    baseUrl: agent.base,
    headers: { cookie: person.cookie },
  })
  const { session, delivery } = await client.sessions.create({
    message,
    ...(clientContext ? { clientContext } : {}),
  } as { message: string })
  const result = await delivery.result()
  const text = JSON.stringify(await session.snapshot())
  return { session, result, text }
}

beforeAll(async () => {
  services = fakeServices()
  const base = await services.start()
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  carol = await people.signIn("carol@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  await people.addMember(alpha, carol)
  await people.setActive(carol, alpha)
  for (const service of ["gmail", "github"] as const)
    await saveIntegration(database.db, SECRET, alpha, alice.userId, service, {
      account: "alice@alpha.test",
      tokens: { access: `alice-${service}` },
    })
  agent = await startAgent({
    name: "apps-eval",
    fixture: new URL("./context-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: { GOOGLE_API_BASE_URL: base, GITHUB_API_BASE_URL: base },
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
  await services?.stop()
})

describe("the person's own apps (G2, B10)", () => {
  it("offers the tools of the apps the person connected, and no others", async () => {
    const mine = await chat(alice, "TOOLS")
    for (const tool of [
      "email_search",
      "email_read",
      "email_send",
      "github_my_work",
    ])
      expect(mine.text).toContain(tool)
    for (const tool of [
      "calendar_events",
      "notion_search",
      "slack_read_channel",
    ])
      expect(mine.text).not.toContain(tool)
    const theirs = await chat(carol, "TOOLS")
    expect(theirs.text).not.toContain("email_search")
    expect(theirs.text).not.toContain("github_my_work")
  })

  it("leaves out the apps turned off in this chat", async () => {
    const off = await chat(alice, "TOOLS", { appsOff: ["gmail", "bogus"] })
    expect(off.text).not.toContain("email_search")
    expect(off.text).toContain("github_my_work")
    // The choice never reaches the model as text.
    const prompt = await chat(alice, "PROMPT", { appsOff: ["gmail"] })
    expect(prompt.text).not.toContain("appsOff")
  })

  it("searches the mailbox with the person's own token, fenced as data", async () => {
    const found = await chat(alice, call("email_search", { query: "invoice" }))
    expect(found.text).toContain("Invoice 42")
    expect(found.text).toContain("app-data")
    const used = services.seen.filter((s) => s.path.startsWith("/gmail/"))
    expect(used.length).toBeGreaterThan(0)
    expect(used.every((s) => s.auth === "Bearer alice-gmail")).toBe(true)
    const work = await chat(alice, call("github_my_work", { kind: "review" }))
    expect(work.text).toContain("Fix the login")
    expect(
      services.seen.find((s) => s.path.startsWith("/search/issues"))?.auth
    ).toBe("Bearer alice-github")
  })

  it("keeps the web conversation's tokens; a model with no list price has no cost (B4, B17)", async () => {
    const turn = await chat(alice, "TOOLS")
    const deadline = Date.now() + 10_000
    let row: Awaited<ReturnType<typeof listChats>>[number] | undefined
    while (Date.now() < deadline) {
      row = (
        await listChats(database.db, {
          organizationId: alpha,
          userId: alice.userId,
        })
      ).find((chat) => chat.id === turn.session.id)
      if (row?.tokens) break
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    expect(row).toMatchObject({ channel: "web", costMicros: null })
    expect(row!.tokens).toBeGreaterThan(0)
  })

  it("sends an email only after the person says yes", async () => {
    const before = services.seen.length
    const turn = await chat(
      alice,
      call("email_send", {
        to: "dana@client.test",
        subject: "Re: Invoice 42",
        body: "Thanks, paid today.",
      })
    )
    expect(turn.result.interactions.length).toBe(1)
    expect(
      services.seen.slice(before).some((s) => s.path.endsWith("/messages/send"))
    ).toBe(false)
    const resumed = await turn.session.respond(
      turn.result.interactions.map((request) => ({
        interactionId: request.interactionId,
        optionId: "approve",
      }))
    )
    await resumed.result()
    const sent = services.seen.find((s) => s.path.endsWith("/messages/send"))
    expect(sent?.auth).toBe("Bearer alice-gmail")
    const raw = JSON.parse(sent!.body).raw as string
    const email = Buffer.from(raw, "base64url").toString("utf8")
    expect(email).toContain("To: dana@client.test")
    expect(email).toContain("Thanks, paid today.")
  })

  it("offers to connect only the apps the person has not connected, and asks back (B7, B8)", async () => {
    const tools = await chat(alice, "TOOLS")
    expect(tools.text).toContain("offer_connection")
    expect(tools.text).toContain("ask_question")
    const offer = await chat(
      alice,
      call("offer_connection", {
        service: "notion",
        reason: "Your notes are in Notion.",
      })
    )
    expect(offer.text).toContain('"ui":"connect"')
    expect(offer.text).toContain("Your notes are in Notion.")
    // An app already connected is not on offer.
    const connected = await chat(
      alice,
      call("offer_connection", { service: "gmail", reason: "Mail." })
    )
    expect(connected.text).not.toContain('"ui":"connect"')
  })

  it("asks to reconnect when the service refuses the token, and marks the connection", async () => {
    await saveIntegration(database.db, SECRET, alpha, alice.userId, "github", {
      account: "alice",
      tokens: { access: "refused" },
    })
    const refused = await chat(alice, call("github_my_work", { kind: "mine" }))
    expect(refused.text).toContain("reconnect")
    const github = (
      await listIntegrations(database.db, alpha, alice.userId)
    ).find((row) => row.service === "github")
    expect(github?.status).toBe("attention")
  })
})
