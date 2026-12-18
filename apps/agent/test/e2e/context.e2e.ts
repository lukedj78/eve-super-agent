import {
  addDataModel,
  addRepository,
  getBrand,
  listRepoNotes,
  listWorkstreams,
  saveAgentContext,
  saveAgentContextUses,
  saveBrand,
  setDataModelAccess,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// What Eve reads before it answers and writes as it works (P-8): the person's agent context (G3) and ongoing work
// (F11), the brand context (F8), repository notes (F9) and the data catalogue (F10). The real agent with a scripted
// mock model; each read and write only for the verified person in their own workspace.

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let alice: Person // owner of Alpha
let bob: Person // owner of Beta
let alpha: string
let beta: string

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

async function chat(person: Person, message: string) {
  const client = new Client({
    baseUrl: agent.base,
    headers: { cookie: person.cookie },
  })
  const { session, delivery } = await client.sessions.create({ message })
  const result = await delivery.result()
  const text = JSON.stringify(await session.snapshot())
  return { session, result, text }
}

/** A turn whose tool waits for a yes (the approval policy asks before a post): approved by the same person. */
async function approved(person: Person, message: string) {
  const turn = await chat(person, message)
  if (turn.result.interactions.length === 0) return turn
  const resumed = await turn.session.respond(
    turn.result.interactions.map((request) => ({
      interactionId: request.interactionId,
      optionId: "approve",
    }))
  )
  await resumed.result()
  return { ...turn, text: JSON.stringify(await turn.session.snapshot()) }
}

async function answer(
  turn: Awaited<ReturnType<typeof chat>>,
  optionId: "approve" | "deny"
) {
  expect(turn.result.interactions.length).toBeGreaterThan(0)
  const resumed = await turn.session.respond(
    turn.result.interactions.map((request) => ({
      interactionId: request.interactionId,
      optionId,
    }))
  )
  await resumed.result()
  return JSON.stringify(await turn.session.snapshot())
}

beforeAll(async () => {
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  bob = await people.signIn("bob@beta.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  beta = await people.createWorkspace(bob, "Beta")
  agent = await startAgent({
    name: "context-eval",
    fixture: new URL("./context-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
})

describe("the person's context (G3)", () => {
  it("is read before each answer, with only the details the person allows", async () => {
    await saveAgentContext(database.db, alpha, alice.userId, {
      agentName: "Nova",
      yourName: "Alice Rossi",
      about: "Runs growth at Alpha, likes short answers",
      email: "alice@alpha.test",
      phone: "+39 333 000 0000",
      address: "Via Roma 1, Milano",
      birthday: "1990-04-02",
    })
    const turn = await chat(alice, "PROMPT")
    expect(turn.text).toContain("You are called: Nova")
    expect(turn.text).toContain("Runs growth at Alpha")
    expect(turn.text).not.toContain("Via Roma 1")
    expect(turn.text).not.toContain("1990-04-02")
    await saveAgentContextUses(database.db, alpha, alice.userId, {
      address: true,
      birthday: false,
      learn: false,
    })
    const after = await chat(alice, "PROMPT")
    expect(after.text).toContain("Via Roma 1")
    expect(after.text).not.toContain("1990-04-02")
    expect(after.text).toContain("turned off learning from chats")
  }, 60_000)

  it("is never read for someone else", async () => {
    const turn = await chat(bob, "PROMPT")
    expect(turn.text).not.toContain("Nova")
    expect(turn.text).not.toContain("Alice Rossi")
  }, 60_000)
})

describe("ongoing work (F11)", () => {
  it("is kept from the chat for the person, and named before the next answer", async () => {
    const turn = await chat(
      alice,
      call("keep_workstream", {
        name: "Q1 launch plan",
        status: "active",
        summary: "Drafting the launch email",
        nextStep: "Send the draft to Marco",
      })
    )
    expect(turn.result.interactions).toEqual([])
    const [work] = await listWorkstreams(database.db, alpha, alice.userId)
    expect(work?.name).toBe("Q1 launch plan")
    expect(work?.chatIds).toEqual([turn.session.id])
    expect(await listWorkstreams(database.db, beta, bob.userId)).toEqual([])
    const next = await chat(alice, "PROMPT")
    expect(next.text).toContain("Q1 launch plan")
    expect(next.text).toContain(work!.id)
  }, 60_000)

  it("cannot be changed by someone else, even with its id", async () => {
    const [work] = await listWorkstreams(database.db, alpha, alice.userId)
    const turn = await chat(
      bob,
      call("keep_workstream", {
        id: work!.id,
        name: "Taken over",
        status: "done",
        summary: "Bob was here",
      })
    )
    expect(turn.text).toContain("No work of this person has that id.")
    const [still] = await listWorkstreams(database.db, alpha, alice.userId)
    expect(still?.name).toBe("Q1 launch plan")
  }, 60_000)
})

describe("brand context (F8)", () => {
  it("is read from the caller's workspace only", async () => {
    await saveBrand(database.db, alpha, alice.userId, {
      sections: [{ id: "voice", body: "Warm, short sentences, no jargon." }],
    })
    const mine = await chat(alice, call("read_brand", {}))
    expect(mine.text).toContain("Warm, short sentences")
    const other = await chat(bob, call("read_brand", {}))
    expect(other.text).not.toContain("Warm, short sentences")
    expect(other.text).toContain("no brand context yet")
  }, 60_000)

  it("changes only as a proposal, after the person's yes, keeping the sections not sent", async () => {
    const proposal = {
      sections: [{ id: "audience", body: "Founders of small shops" }],
      reason: "The team now sells to shops",
    }
    const denied = await chat(alice, call("propose_brand_change", proposal))
    expect(denied.text).toContain("Propose a change to the brand context")
    await answer(denied, "deny")
    expect((await getBrand(database.db, alpha))?.proposal).toBeNull()
    const turn = await chat(alice, call("propose_brand_change", proposal))
    await answer(turn, "approve")
    const brand = await getBrand(database.db, alpha)
    expect(brand?.version).toBe(1)
    expect(brand?.sections).toEqual([
      { id: "voice", body: "Warm, short sentences, no jargon." },
    ])
    expect(brand?.proposal?.sections).toEqual([
      { id: "voice", body: "Warm, short sentences, no jargon." },
      { id: "audience", body: "Founders of small shops" },
    ])
    expect((await getBrand(database.db, beta))?.proposal ?? null).toBeNull()
  }, 60_000)
})

describe("repository notes (F9)", () => {
  it("are read and added only for a repository of the caller's workspace", async () => {
    const repo = await addRepository(
      database.db,
      alpha,
      alice.userId,
      "acme/web"
    )
    const added = await approved(
      alice,
      call("add_repo_note", {
        repository: "Acme/Web",
        kind: "build",
        text: "Run pnpm test:e2e before merging",
        from: "PR #12",
      })
    )
    expect(added.text).toContain('"added":true')
    const notes = await listRepoNotes(database.db, alpha, repo.id)
    expect(notes?.[0]).toMatchObject({
      text: "Run pnpm test:e2e before merging",
      source: "PR #12",
      author: { kind: "agent" },
    })
    const read = await chat(
      alice,
      call("read_repo_notes", { repository: "acme/web" })
    )
    expect(read.text).toContain("Run pnpm test:e2e before merging")
    const other = await chat(
      bob,
      call("read_repo_notes", { repository: "acme/web" })
    )
    expect(other.text).not.toContain("Run pnpm test:e2e")
    const write = await approved(
      bob,
      call("add_repo_note", {
        repository: "acme/web",
        kind: "gotcha",
        text: "x",
      })
    )
    expect(write.text).toContain("not listed in the workspace")
    expect(await listRepoNotes(database.db, alpha, repo.id)).toHaveLength(1)
  }, 60_000)
})

describe("data catalogue (F10)", () => {
  it("lists the tables Eve may query with their access, and never a blocked one", async () => {
    const draft = (name: string) => ({
      name,
      description: `The ${name} table`,
      location: "warehouse.analytics",
      columns: "id text The id",
      examples: "How many last week?",
    })
    await addDataModel(database.db, alpha, alice.userId, draft("orders"))
    const secret = await addDataModel(
      database.db,
      alpha,
      alice.userId,
      draft("salaries")
    )
    const free = await addDataModel(
      database.db,
      alpha,
      alice.userId,
      draft("visits")
    )
    await setDataModelAccess(database.db, alpha, secret, "blocked")
    await setDataModelAccess(database.db, alpha, free, "allowed")
    const turn = await chat(alice, call("read_data_catalogue", {}))
    expect(turn.text).toContain("orders")
    expect(turn.text).toContain("ask first")
    expect(turn.text).toContain("query freely")
    expect(turn.text).not.toContain("salaries")
    const blocked = await chat(
      alice,
      call("read_data_catalogue", { table: "salaries" })
    )
    expect(blocked.text).toContain("No table you may query has that name")
    const other = await chat(bob, call("read_data_catalogue", {}))
    expect(other.text).not.toContain("orders")
  }, 60_000)
})
