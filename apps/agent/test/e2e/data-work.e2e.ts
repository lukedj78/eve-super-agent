import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"

import {
  addDataModel,
  getContentDraft,
  recordContentDraft,
  reviseContentDraft,
  setDataModelAccess,
  setModule,
} from "@eve-super-agent/db"
import { sql } from "drizzle-orm"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// Queries and publications (E7, E9), end to end: the real agent with a scripted mock model, a Postgres warehouse (the
// test database, with an analytics schema of its own) and a stand-in for the CMS that keeps what it is sent. A query
// reads only the data catalogue's tables, runs on its own when cheap and allowed, asks first on a table that says so,
// and comes back as the analyst card's chart and table; it never writes. A publication goes out once approved, piece
// by piece, stops at the first failure and says who approved it.

const FAIL_TITLE = "Pricing page refresh"

function fakeCms() {
  const received: Record<string, unknown>[] = []
  const server: Server = createServer((request, response) => {
    let raw = ""
    request.on("data", (chunk) => (raw += chunk))
    request.on("end", () => {
      const body = JSON.parse(raw || "{}") as Record<string, unknown>
      received.push({ ...body, authorization: request.headers.authorization })
      response.setHeader("content-type", "application/json")
      if (body.title === FAIL_TITLE) {
        response.statusCode = 422
        response.end(JSON.stringify({ message: "the slug is taken" }))
        return
      }
      response.end(JSON.stringify({ id: `cms-${received.length}` }))
    })
  })
  return {
    received,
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
let cms: ReturnType<typeof fakeCms>
let alice: Person
let alpha: string

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

type Session = Awaited<ReturnType<Client["sessions"]["create"]>>["session"]
type Result = {
  reply?: string | undefined
  interactions: readonly { interactionId: string }[]
}

const client = () =>
  new Client({ baseUrl: agent.base, headers: { cookie: alice.cookie } })

/** One call in a new session: what it asked (if anything), then its result once approved. */
async function asAlice(name: string, input: unknown) {
  const { session, delivery } = await client().sessions.create({
    message: call(name, input),
  })
  const first = await delivery.result()
  const asked = first.interactions.length
  let current: Result = first
  while (current.interactions.length)
    current = await (
      await (session as Session).respond(
        current.interactions.map((request) => ({
          interactionId: request.interactionId,
          optionId: "approve",
        }))
      )
    ).result()
  return { asked, reply: said(current.reply ?? "") }
}

/** What the call's tool said, as the model read it: the mock model replies with the session's tool results. */
function said(reply: string): string {
  if (!reply.startsWith("results: ")) return reply
  const results = JSON.parse(reply.slice("results: ".length)) as {
    output?: unknown
  }[]
  return results
    .map((result) =>
      typeof result.output === "string"
        ? result.output
        : JSON.stringify(result.output ?? null)
    )
    .join("\n")
}

/** The fields estimate_query hands run_query, read from its answer. */
function runFields(reply: string) {
  const match = /call run_query with exactly: (\{.*\})/.exec(reply)
  expect(match, reply).not.toBeNull()
  return JSON.parse(match![1]!) as Record<string, unknown>
}

beforeAll(async () => {
  cms = fakeCms()
  const cmsBase = await cms.start()
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  await database.db.execute(sql`CREATE SCHEMA analytics`)
  await database.db.execute(
    sql`CREATE TABLE analytics.signups (week text NOT NULL, plan text NOT NULL, signups integer NOT NULL)`
  )
  await database.db.execute(
    sql`INSERT INTO analytics.signups VALUES ('W45', 'pro', 160), ('W46', 'pro', 171), ('W47', 'pro', 173), ('W48', 'pro', 142)`
  )
  await database.db.execute(
    sql`CREATE TABLE analytics.salaries (person text NOT NULL, amount integer NOT NULL)`
  )
  await database.db.execute(
    sql`CREATE TABLE analytics.refunds (week text NOT NULL, amount integer NOT NULL)`
  )
  const signups = await addDataModel(database.db, alpha, alice.userId, {
    name: "analytics.signups",
    description: "One row per week and plan",
    location: "Warehouse › analytics",
    columns: "week text the week\nplan text the plan\nsignups integer new signups",
    examples: "Signups per week",
  })
  await setDataModelAccess(database.db, alpha, signups, "allowed")
  const refunds = await addDataModel(database.db, alpha, alice.userId, {
    name: "analytics.refunds",
    description: "Refunds per week",
    location: "Warehouse › analytics",
    columns: "week text the week\namount integer refunded",
    examples: "",
  })
  await setDataModelAccess(database.db, alpha, refunds, "ask")
  const salaries = await addDataModel(database.db, alpha, alice.userId, {
    name: "analytics.salaries",
    description: "Pay",
    location: "Warehouse › analytics",
    columns: "person text who\namount integer pay",
    examples: "",
  })
  await setDataModelAccess(database.db, alpha, salaries, "blocked")
  agent = await startAgent({
    name: "data-work-eval",
    fixture: new URL("./context-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
    env: {
      EVE_WAREHOUSE: "postgres",
      EVE_WAREHOUSE_URL: database.url,
      EVE_CMS: "webhook",
      EVE_CMS_URL: `${cmsBase}/publish`,
      EVE_CMS_TOKEN: "cms-test-token",
      EVE_CMS_NAME: "the Acme website",
    },
  })
}, 180_000)

afterAll(async () => {
  if (process.env.SHOW_AGENT_LOG) console.log(agent?.log())
  await agent?.stop()
  await database?.stop()
  await cms?.stop()
})

describe("queries (E7)", () => {
  it("are not offered while the workspace has the Data analyst module off", async () => {
    const { delivery } = await client().sessions.create({ message: "TOOLS" })
    expect((await delivery.result()).reply).not.toContain("run_query")
    await setModule(database.db, alpha, alice.userId, "analyst", true)
    const again = await client().sessions.create({ message: "TOOLS" })
    const offered = (await again.delivery.result()).reply
    expect(offered).toContain("estimate_query")
    expect(offered).toContain("run_query")
  }, 60_000)

  it("run on their own on an allowed table, cheap, and answer with the card's chart and table", async () => {
    const query =
      "SELECT week, sum(signups) AS signups FROM analytics.signups GROUP BY week ORDER BY week"
    const planned = await asAlice("estimate_query", {
      sql: query,
      description: "It reads the weekly signups.",
    })
    expect(planned.asked).toBe(0)
    expect(planned.reply).toContain("Reads analytics.signups; no charge")
    expect(planned.reply).toContain("it runs on its own")
    const fields = runFields(planned.reply)
    expect(fields).toMatchObject({
      ui: "query-cost",
      askedBy: expect.any(String),
      sql: query,
      cost: { estimate: "no charge" },
    })
    const ran = await asAlice("run_query", {
      ...fields,
      chart: { title: "Signups per week", description: "Last four weeks" },
    })
    expect(ran.asked).toBe(0)
    expect(ran.reply).toContain("4 rows. Columns: week, signups.")
    expect(ran.reply).toContain('["W45","160"]')
  }, 60_000)

  it("ask first on a table that says so", async () => {
    const planned = await asAlice("estimate_query", {
      sql: "SELECT week, amount FROM analytics.refunds",
      description: "It reads the refunds.",
    })
    expect(planned.reply).toContain("it asks first")
    const ran = await asAlice("run_query", runFields(planned.reply))
    expect(ran.asked).toBe(1)
    expect(ran.reply).toContain("Columns: week, amount")
  }, 60_000)

  it("never read a blocked table, a table outside the catalogue, or write", async () => {
    const blocked = await asAlice("estimate_query", {
      sql: "SELECT * FROM analytics.salaries",
      description: "It reads pay.",
    })
    expect(blocked.reply).toContain(
      "analytics.salaries is not a table Eve may query"
    )
    const hidden = await asAlice("estimate_query", {
      sql: 'SELECT * FROM "user"',
      description: "It reads the app's people.",
    })
    expect(hidden.reply).toContain("is not a table Eve may query")
    const writes = await asAlice("estimate_query", {
      sql: "DELETE FROM analytics.signups",
      description: "It cleans up.",
    })
    expect(writes.reply).toContain("Only a SELECT reads the warehouse")
    const sneaky = await asAlice("estimate_query", {
      sql: "SELECT 1 FROM analytics.signups; DROP TABLE analytics.signups",
      description: "It cleans up.",
    })
    expect(sneaky.reply).toContain("Run one statement at a time")
    const left = await database.db.execute(
      sql`SELECT count(*)::int AS n FROM analytics.signups`
    )
    expect(left.rows[0]).toEqual({ n: 4 })
  }, 60_000)

  it("refuse fields that are not the estimate's", async () => {
    const planned = await asAlice("estimate_query", {
      sql: "SELECT week FROM analytics.signups",
      description: "It reads the weeks.",
    })
    const ran = await asAlice("run_query", {
      ...runFields(planned.reply),
      askedBy: "Someone else",
    })
    expect(ran.reply).toContain("Pass the fields estimate_query returned")
  }, 60_000)
})

describe("publications (E9)", () => {
  const draft = (title: string) =>
    recordContentDraft(database.db, alpha, {
      createdBy: alice.userId,
      title,
      kind: "Blog post",
      style: "Announcement",
      body: [
        { kind: "heading", text: title },
        { kind: "paragraph", text: "It is out today." },
      ],
    })
  const item = (draftId: string, title: string, version = 1) => ({
    draftId,
    title,
    kind: "entry",
    icon: "file-text",
    detail: `Blog post · version ${version}`,
    change: "new",
  })

  it("go out once approved, and say who approved them", async () => {
    const id = await draft("Introducing Acme Studio 2.0")
    const published = await asAlice("cms_publish", {
      ui: "publication",
      destination: "the Acme website",
      items: [item(id, "Introducing Acme Studio 2.0")],
    })
    expect(published.asked).toBe(1)
    expect(published.reply).toContain(
      "Published to the Acme website: Introducing Acme Studio 2.0."
    )
    expect(cms.received).toHaveLength(1)
    expect(cms.received[0]).toMatchObject({
      id,
      title: "Introducing Acme Studio 2.0",
      version: 1,
      markdown: "## Introducing Acme Studio 2.0\n\nIt is out today.",
      authorization: "Bearer cms-test-token",
    })
    const saved = (await getContentDraft(database.db, alpha, id))!
    expect(saved).toMatchObject({ publishedRef: "cms-1", publishedVersion: 1 })

    // Revised and published again: the same entry in the CMS.
    await reviseContentDraft(database.db, alpha, id, {
      title: "Introducing Acme Studio 2.0",
      body: [{ kind: "paragraph", text: "Now with teams." }],
    })
    const stale = await asAlice("cms_publish", {
      ui: "publication",
      destination: "the Acme website",
      items: [item(id, "Introducing Acme Studio 2.0", 1)],
    })
    expect(stale.reply).toContain("changed since the card was drawn")
    await asAlice("cms_publish", {
      ui: "publication",
      destination: "the Acme website",
      items: [{ ...item(id, "Introducing Acme Studio 2.0", 2), change: "changed" }],
    })
    expect(cms.received.at(-1)).toMatchObject({ id: "cms-1", version: 2 })
  }, 60_000)

  it("stop at the first failure and leave the rest unpublished", async () => {
    const first = await draft("December newsletter")
    const failing = await draft(FAIL_TITLE)
    const last = await draft("Year in review")
    const before = cms.received.length
    const result = await asAlice("cms_publish", {
      ui: "publication",
      destination: "the Acme website",
      items: [
        item(first, "December newsletter"),
        item(failing, FAIL_TITLE),
        item(last, "Year in review"),
      ],
    })
    expect(result.reply).toContain(
      `"${FAIL_TITLE}" did not publish: The CMS refused publishing it: the slug is taken. The piece after it was not published.`
    )
    expect(result.reply).toContain("Published: December newsletter.")
    expect(cms.received.slice(before).map((piece) => piece.title)).toEqual([
      "December newsletter",
      FAIL_TITLE,
    ])
    expect((await getContentDraft(database.db, alpha, last))!.publishedAt).toBeNull()
  }, 60_000)

  it("publish only saved drafts, under their own title", async () => {
    const result = await asAlice("cms_publish", {
      ui: "publication",
      destination: "the Acme website",
      items: [item("not-a-draft", "Something else")],
    })
    expect(result.reply).toContain('There is no saved draft "Something else"')
  }, 60_000)
})
