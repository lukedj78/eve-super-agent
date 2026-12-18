import {
  listPersonalMemories,
  listTeamMemories,
  saveMemorySettings,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// The agent's own tools, end to end: the real agent with a scripted mock model that calls one tool per message. Each
// tool must act only for the verified person in their workspace, and ask first where the person or the product says so.

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let people: ReturnType<typeof createPeople>
let alice: Person // owner of Alpha
let bob: Person // owner of Beta
let alpha: string
let beta: string

const call = (name: string, input: unknown) =>
  `CALL ${JSON.stringify({ name, input })}`

/** Sends one message as this person through the eve client and waits for the turn to settle or ask. */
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

/** Answers every approval the turn opened, and returns what the session recorded after. */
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
  people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  bob = await people.signIn("bob@beta.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  beta = await people.createWorkspace(bob, "Beta")
  agent = await startAgent({
    name: "tools-eval",
    fixture: new URL("./tools-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
})

describe("memory tools", () => {
  it("save a fact for the person who said it, in their workspace only", async () => {
    const turn = await chat(
      alice,
      call("memory__remember", {
        text: "Alice works from Milan",
        category: "work",
      })
    )
    expect(turn.result.interactions).toEqual([])
    expect(turn.text).toContain("saved")
    const mine = await listPersonalMemories(database.db, alpha, alice.userId)
    expect(mine.map((m) => m.text)).toEqual(["Alice works from Milan"])
    expect(await listPersonalMemories(database.db, beta, alice.userId)).toEqual(
      []
    )
    expect(await listPersonalMemories(database.db, beta, bob.userId)).toEqual(
      []
    )
  }, 60_000)

  it("cannot forget another person's fact, even with its id and a yes", async () => {
    const [fact] = await listPersonalMemories(database.db, alpha, alice.userId)
    const turn = await chat(bob, call("memory__forget", { id: fact!.id }))
    expect(turn.text).toContain("Forget this fact for good?")
    const after = await answer(turn, "approve")
    expect(after).toContain("No fact of this person has that id.")
    expect(
      await listPersonalMemories(database.db, alpha, alice.userId)
    ).toHaveLength(1)
  }, 60_000)

  it("forget the person's own fact after their yes, and not after a no", async () => {
    const [fact] = await listPersonalMemories(database.db, alpha, alice.userId)
    const denied = await chat(alice, call("memory__forget", { id: fact!.id }))
    await answer(denied, "deny")
    expect(
      await listPersonalMemories(database.db, alpha, alice.userId)
    ).toHaveLength(1)
    const approved = await chat(alice, call("memory__forget", { id: fact!.id }))
    await answer(approved, "approve")
    expect(
      await listPersonalMemories(database.db, alpha, alice.userId)
    ).toEqual([])
  }, 60_000)

  it("ask before saving when the person chose to", async () => {
    await saveMemorySettings(database.db, alpha, alice.userId, {
      save: true,
      askFirst: true,
    })
    const turn = await chat(
      alice,
      call("memory__remember", {
        text: "Alice likes tea",
        category: "preferences",
      })
    )
    expect(turn.text).toContain("Remember “Alice likes tea”?")
    expect(
      await listPersonalMemories(database.db, alpha, alice.userId)
    ).toEqual([])
    await answer(turn, "approve")
    const texts = (
      await listPersonalMemories(database.db, alpha, alice.userId)
    ).map((m) => m.text)
    expect(texts).toEqual(["Alice likes tea"])
  }, 60_000)

  it("are not there at all once the person turns saving off", async () => {
    await saveMemorySettings(database.db, alpha, alice.userId, {
      save: false,
      askFirst: false,
    })
    const turn = await chat(
      alice,
      call("memory__remember", { text: "Should not stay", category: "work" })
    )
    expect(turn.result.interactions).toEqual([])
    const texts = (
      await listPersonalMemories(database.db, alpha, alice.userId)
    ).map((m) => m.text)
    expect(texts).not.toContain("Should not stay")
  }, 60_000)

  it("leave a team suggestion for the admins only after the person's yes", async () => {
    const turn = await chat(
      bob,
      call("memory__suggest_team_fact", { text: "Beta ships on Fridays" })
    )
    expect(turn.text).toContain("Suggest to your workspace admins")
    expect(await listTeamMemories(database.db, beta, "suggested")).toEqual([])
    await answer(turn, "approve")
    const suggested = await listTeamMemories(database.db, beta, "suggested")
    expect(suggested.map((m) => m.text)).toEqual(["Beta ships on Fridays"])
    expect(suggested[0]!.author).toEqual({ kind: "agent" })
    expect(await listTeamMemories(database.db, alpha, "suggested")).toEqual([])
  }, 60_000)
})
