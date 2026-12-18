import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import {
  getBrowserSession,
  getBrowserShotImage,
  listRuns,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// Eve's browser (D1, D2, E13), end to end: the real agent with a scripted mock model drives the local stand-in for the
// browser (a Chromium on this machine) on a small site. The task asks once, each step lands on the task's page and in its
// run, a screenshot is kept, a password goes to the person through a handoff, and the end closes the run.

const SITE = `<!doctype html><title>Rooms</title>
<h1>Book a room</h1>
<form action="/booked" method="get">
  <label for="who">Your name</label><input id="who" name="who">
  <label for="pw">Password</label><input id="pw" name="pw" type="password">
  <button type="submit">Book</button>
</form>`

function site() {
  const server: Server = createServer((request, response) => {
    response.setHeader("content-type", "text/html")
    if (request.url?.startsWith("/booked"))
      return response.end(
        `<!doctype html><title>Booked</title><p>Booked for ${new URL(request.url, "http://x").searchParams.get("who")}</p>`
      )
    response.end(SITE)
  })
  return {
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
let rooms: ReturnType<typeof site>
let base: string
let alice: Person
let alpha: string

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

beforeAll(async () => {
  rooms = site()
  base = await rooms.start()
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  agent = await startAgent({
    name: "browser-eval",
    fixture: new URL("./context-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: {
      EVE_BROWSER: "local",
      ...(process.env.EVE_BROWSER_EXECUTABLE
        ? { EVE_BROWSER_EXECUTABLE: process.env.EVE_BROWSER_EXECUTABLE }
        : {}),
    },
  })
}, 180_000)

afterAll(async () => {
  if (process.env.SHOW_AGENT_LOG) console.log(agent?.log())
  await agent?.stop()
  await database?.stop()
  await rooms?.stop()
})

describe("Eve's browser (D1, D2, E13)", () => {
  it("does a task in the browser the person approved, step by step, and records it", async () => {
    const client = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    })
    const { session, delivery } = await client.sessions.create({
      message: call("browser_open", { task: "book the room", url: base }),
    })
    const asked = await delivery.result()
    // The task asks once, under the workspace's rule for the browser.
    expect(asked.interactions).toHaveLength(1)
    const opened = await (
      await session.respond(
        asked.interactions.map((request) => ({
          interactionId: request.interactionId,
          optionId: "approve",
        }))
      )
    ).result()
    expect(opened.reply).toContain("Book a room")
    expect(opened.reply).toContain("web-page")
    // Each step after it goes on without asking.
    const typed = await (
      await session.send(
        call("browser_act", { action: "type", n: 1, value: "Alice" })
      )
    ).result()
    expect(typed.interactions).toHaveLength(0)
    expect(typed.reply).toContain('(now \\"Alice\\")')
    // A password is the person's to type.
    const password = await (
      await session.send(
        call("browser_act", { action: "type", n: 2, value: "secret" })
      )
    ).result()
    expect(password.reply).toContain("Eve does not type passwords")
    const booked = await (
      await session.send(call("browser_act", { action: "click", n: 3 }))
    ).result()
    expect(booked.reply).toContain("Booked for Alice")
    await (
      await session.send(
        call("browser_act", { action: "screenshot", value: "The booking" })
      )
    ).result()
    await (
      await session.send(
        call("browser_finish", { done: true, summary: "Booked the room." })
      )
    ).result()

    const [run] = await listRuns(getDbOf(), {
      organizationId: alpha,
      userId: alice.userId,
      manager: true,
    })
    expect(run).toMatchObject({ outcome: "succeeded", title: "book the room" })
    expect(run!.sites).toEqual(["127.0.0.1"])
    const task = await getBrowserSession(
      getDbOf(),
      alpha,
      alice.userId,
      run!.sessionId!
    )
    expect(task).toMatchObject({
      status: "done",
      approved: true,
      remoteId: null,
    })
    const steps = task!.turns.flatMap((turn) =>
      turn.role === "eve" ? (turn.steps ?? []).map((s) => s.label) : []
    )
    expect(steps).toEqual([
      "Opened 127.0.0.1",
      "Typed into control 1",
      'Clicked "Book"',
      "Took a screenshot: The booking",
    ])
    expect(task!.shots).toHaveLength(1)
    const image = await getBrowserShotImage(
      getDbOf(),
      alpha,
      alice.userId,
      task!.shots[0]!.id
    )
    expect(image?.byteLength).toBeGreaterThan(1000)
  }, 120_000)

  it("hands the screen to the person and waits", async () => {
    const client = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    })
    const { session, delivery } = await client.sessions.create({
      message: call("browser_open", { task: "sign in", url: base }),
    })
    const asked = await delivery.result()
    await (
      await session.respond(
        asked.interactions.map((request) => ({
          interactionId: request.interactionId,
          optionId: "approve",
        }))
      )
    ).result()
    const handed = await (
      await session.send(
        call("browser_handoff", {
          need: "Type your password",
          steps: ["Type it in the Password field", "Press Book"],
        })
      )
    ).result()
    // The call ends the turn: the chat draws the link, and nothing more is said.
    expect(handed.reply).toBeUndefined()
    const events = JSON.stringify(await session.snapshot())
    expect(events).toContain('"ui":"browser-handoff"')
    expect(events).toContain("/handoff/")
    const runs = await listRuns(getDbOf(), {
      organizationId: alpha,
      userId: alice.userId,
      manager: true,
    })
    const run = runs.find((r) => r.title === "sign in")
    expect(run?.outcome).toBe("needs-you")
    const task = await getBrowserSession(
      getDbOf(),
      alpha,
      alice.userId,
      run!.sessionId!
    )
    expect(task?.status).toBe("waiting")
  }, 120_000)
})

function getDbOf() {
  return database.db
}
