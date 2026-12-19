import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import {
  decideLoginRequest,
  getBrowserSession,
  getBrowserShotImage,
  listBrowserIdentities,
  listRuns,
  saveVaultItem,
  setModule,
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

const LOGIN = `<!doctype html><title>Supplier</title>
<h1>Sign in</h1>
<form action="/account" method="post">
  <label for="user">Email</label><input id="user" name="user" type="email" autocomplete="username">
  <label for="pass">Password</label><input id="pass" name="pass" type="password">
  <button type="submit">Sign in</button>
</form>`

const ACCOUNT = `<!doctype html><title>Checkout</title>
<h1>Welcome alice@alpha.test</h1>
<p>Office chair, total €90.00, paid with the card on file.</p>
<form action="/ordered" method="get"><button type="submit">Place order</button></form>`

function site() {
  const server: Server = createServer((request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8")
    if (request.url === "/login") return response.end(LOGIN)
    if (request.url === "/account" && request.method === "POST") {
      let body = ""
      request.on("data", (chunk) => (body += chunk))
      request.on("end", () => {
        const form = new URLSearchParams(body)
        response.end(
          form.get("user") === "alice@alpha.test" &&
            form.get("pass") === "correct horse"
            ? ACCOUNT
            : LOGIN
        )
      })
      return
    }
    if (request.url?.startsWith("/ordered"))
      return response.end(
        "<!doctype html><title>Ordered</title><p>Order placed. Order number AC-5821</p>"
      )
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
  // The Browser module is off until the workspace turns it on (H2).
  await setModule(database.db, alpha, alice.userId, "browser", true)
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
  it("offers no browser while the workspace has the Browser module off", async () => {
    await setModule(database.db, alpha, alice.userId, "browser", false)
    try {
      const client = new Client({
        baseUrl: agent.base,
        headers: { cookie: alice.cookie },
      })
      const { delivery } = await client.sessions.create({
        message: call("browser_open", { task: "book the room", url: base }),
      })
      const result = await delivery.result()
      expect(result.interactions).toHaveLength(0)
      expect(
        await listRuns(database.db, {
          organizationId: alpha,
          userId: alice.userId,
          manager: true,
        })
      ).toHaveLength(0)
    } finally {
      await setModule(database.db, alpha, alice.userId, "browser", true)
    }
  }, 60_000)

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

  it("signs in with the saved login once the person approves, and pays under the limit", async () => {
    await saveVaultItem(getDbOf(), SECRET, alpha, alice.userId, {
      kind: "login",
      site: "127.0.0.1",
      username: "alice@alpha.test",
      password: "correct horse",
    })
    const client = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    })
    const { session, delivery } = await client.sessions.create({
      message: call("browser_open", {
        task: "order the chair",
        url: `${base}/login`,
      }),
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
    // "Ask before signing in" is on by default: a card with the approval link, and Eve waits.
    const waiting = await (
      await session.send(
        call("browser_sign_in", { reason: "To place the chair order" })
      )
    ).result()
    expect(waiting.reply).toContain("card to approve signing in")
    const token = /\/approve\/([A-Za-z0-9_-]+)/.exec(
      JSON.stringify(await session.snapshot())
    )?.[1]
    expect(token).toBeTruthy()
    await decideLoginRequest(getDbOf(), token!, alice.userId, "approved")
    // Approved: the vault login fills the form; the password never reaches the model.
    const signedIn = await (
      await session.send(
        call("browser_sign_in", { reason: "To place the chair order" })
      )
    ).result()
    expect(signedIn.reply).toContain("Signed in.")
    expect(signedIn.reply).toContain("Welcome alice@alpha.test")
    expect(JSON.stringify(await session.snapshot())).not.toContain(
      "correct horse"
    )
    expect(
      await listBrowserIdentities(getDbOf(), alpha, alice.userId)
    ).toMatchObject([
      { site: "127.0.0.1", login: "alice@alpha.test", status: "signed-in" },
    ])
    // Over the purchase limit (100 by default): refused before anyone is asked.
    const order = {
      ui: "purchase",
      item: "Office chair",
      seller: "Supplier",
      card: "Card on file",
      lines: [{ label: "Office chair", value: "€90.00" }],
      checks: ["Under your 100 limit"],
      n: 1,
    }
    const over = await (
      await session.send(
        call("browser_purchase", { ...order, total: "€150.00" })
      )
    ).result()
    expect(over.interactions).toHaveLength(0)
    expect(over.reply).toContain("purchase limit of 100")
    // Under it but not the total the checkout shows: approved, then cancelled at payment, nothing clicked.
    const other = await (
      await session.send(
        call("browser_purchase", { ...order, total: "€80.00" })
      )
    ).result()
    expect(other.interactions).toHaveLength(1)
    const changed = await (
      await session.respond(
        other.interactions.map((request) => ({
          interactionId: request.interactionId,
          optionId: "approve",
        }))
      )
    ).result()
    expect(changed.reply).toContain("The checkout now asks €90.00")
    // The approved total: the person approves this payment, then Eve places the order and names it.
    const pay = await (
      await session.send(
        call("browser_purchase", { ...order, total: "€90.00" })
      )
    ).result()
    expect(pay.interactions).toHaveLength(1)
    const paid = await (
      await session.respond(
        pay.interactions.map((request) => ({
          interactionId: request.interactionId,
          optionId: "approve",
        }))
      )
    ).result()
    expect(paid.reply).toContain("Order placed")
    const snapshot = JSON.stringify(await session.snapshot())
    expect(snapshot).toContain('"ui":"purchase-result"')
    expect(snapshot).toContain('"order":"AC-5821"')
  }, 120_000)
})

function getDbOf() {
  return database.db
}
