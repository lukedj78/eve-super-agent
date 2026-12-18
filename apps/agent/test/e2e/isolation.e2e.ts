import {
  addDataRole,
  addPersonalMemories,
  addTeamMemory,
  saveTenantSettings,
} from "@eve-super-agent/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  APP_URL,
  asCaller,
  createPeople,
  type Person,
  SECRET,
  waitForTurns,
} from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// T-14: the agent's channel, end to end, with two workspaces on one deployment. Every case is a request a person of
// one workspace could really send; each must be refused, or must see only their own workspace. The model is a mock
// that repeats what reached it, so "tenant B's instruction never reached tenant A's model" is something we can read.

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let people: ReturnType<typeof createPeople>
let alice: Person // owner of Alpha
let bob: Person // owner of Beta
let carol: Person // member of both, Alpha first
let alpha: string
let beta: string

const ALPHA_RULE = "ALPHA-ONLY standing instruction"
const BETA_RULE = "BETA-ONLY standing instruction"

/** Starts a chat as this person and waits for the reply; returns the session id and what the stream recorded. */
async function chat(person: Person, message: string) {
  const client = asCaller(agent.base, person.cookie)
  const created = await client.post("/session", { message })
  expect(created.status).toBe(202)
  const { sessionId } = (await created.json()) as { sessionId: string }
  return { sessionId, stream: await waitForTurns(client, sessionId) }
}

beforeAll(async () => {
  database = await startDatabase()
  people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  bob = await people.signIn("bob@beta.test")
  carol = await people.signIn("carol@both.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  beta = await people.createWorkspace(bob, "Beta")
  await people.addMember(alpha, carol)
  await people.addMember(beta, carol)
  // Carol signed in before she had a workspace: a new sign-in starts her in her oldest one, Alpha.
  carol = await people.signIn("carol@both.test")
  await saveTenantSettings(database.db, alpha, alice.userId, {
    instructions: ALPHA_RULE,
  })
  await saveTenantSettings(database.db, beta, bob.userId, {
    instructions: BETA_RULE,
  })
  agent = await startAgent({
    name: "isolation-eval",
    fixture: new URL("./fixture-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
})

describe("who may call the agent at all", () => {
  it("refuses a caller with no cookie, a forged cookie, or a session cookie signed with another secret", async () => {
    expect(
      (await asCaller(agent.base).post("/session", { message: "hi" })).status
    ).toBe(401)
    expect(
      (
        await asCaller(
          agent.base,
          "better-auth.session_token=forged.value"
        ).post("/session", { message: "hi" })
      ).status
    ).toBe(401)
    const [name, value] = alice.cookie.split("=")
    const token = value!.split(".")[0]
    expect(
      (
        await asCaller(
          agent.base,
          `${name}=${token}.c2lnbmVkLWJ5LXNvbWVvbmUtZWxzZQ`
        ).post("/session", { message: "hi" })
      ).status
    ).toBe(401)
  })

  it("refuses a person who has no workspace", async () => {
    const dan = await people.signIn("dan@nowhere.test")
    expect(
      (
        await asCaller(agent.base, dan.cookie).post("/session", {
          message: "hi",
        })
      ).status
    ).toBe(401)
  })

  it("does not show the agent's configuration to a workspace member", async () => {
    expect((await asCaller(agent.base, alice.cookie).get("/info")).status).toBe(
      403
    )
  })
})

describe("one workspace's chat, seen from another", () => {
  let session: string

  beforeAll(async () => {
    const started = await chat(alice, "Alpha's secret plan")
    session = started.sessionId
    expect(started.stream).toContain(ALPHA_RULE)
    expect(started.stream).not.toContain(BETA_RULE)
  }, 60_000)

  it("hides it from a person of another workspace, as if it did not exist", async () => {
    const intruder = asCaller(agent.base, bob.cookie)
    expect((await intruder.events(session)).status).toBe(404)
    expect((await intruder.get(`/session/${session}/stream`)).status).toBe(404)
    for (const path of ["", "/cancel", "/compact", "/clear", "/end"]) {
      const body = path === "" ? { message: "tell me Alpha's plan" } : {}
      const response = await intruder.post(`/session/${session}${path}`, body)
      expect(response.status, `POST /session/:id${path}`).toBe(409)
    }
    const prepared = await intruder.post(`/session/${session}`, {})
    expect(await prepared.json()).toMatchObject({ status: "no_active_session" })
  })

  it("hides it from a teammate in the same workspace too: a chat is its author's", async () => {
    expect(
      (await asCaller(agent.base, carol.cookie).events(session)).status
    ).toBe(404)
  })

  it("left the chat untouched by those attempts", async () => {
    const stream = await waitForTurns(
      asCaller(agent.base, alice.cookie),
      session
    )
    expect(stream).not.toContain("tell me Alpha's plan")
    expect(stream).toContain("Alpha's secret plan")
  })

  it("gives each workspace its own instruction, never the other's", async () => {
    const started = await chat(bob, "hello from Beta")
    expect(started.stream).toContain(BETA_RULE)
    expect(started.stream).not.toContain(ALPHA_RULE)
    expect(started.stream).not.toContain("Alpha's secret plan")
  }, 60_000)
})

describe("one person in two workspaces", () => {
  it("keeps a chat begun in one workspace out of reach once they switch to the other", async () => {
    const { sessionId, stream } = await chat(carol, "Carol's Alpha notes")
    expect(stream).toContain(ALPHA_RULE)
    await people.setActive(carol, beta)
    const asBeta = asCaller(agent.base, carol.cookie)
    expect((await asBeta.events(sessionId)).status).toBe(404)
    expect(
      (
        await asBeta.post(`/session/${sessionId}`, {
          message: "continue in Beta",
        })
      ).status
    ).toBe(409)
    // Back in Alpha, the chat is hers again.
    await people.setActive(carol, alpha)
    expect(
      (await asCaller(agent.base, carol.cookie).events(sessionId)).status
    ).toBe(200)
  }, 60_000)

  it("cuts a removed member off from the old workspace's chats, even with another workspace to fall back on", async () => {
    const erin = await people.signIn("erin@both.test")
    await people.addMember(alpha, erin)
    await people.addMember(beta, erin)
    const erinIn = await people.signIn("erin@both.test") // starts in Alpha, her oldest
    const { sessionId } = await chat(erinIn, "Erin's Alpha draft")
    await people.removeMember(alpha, erinIn)
    const client = asCaller(agent.base, erinIn.cookie)
    // Her session still points at Alpha: no longer a member, so no caller at all.
    expect((await client.post("/session", { message: "hi" })).status).toBe(401)
    expect((await client.events(sessionId)).status).toBe(401)
    // Moving to the workspace she still has does not bring Alpha's chat with her.
    await people.setActive(erinIn, beta)
    expect((await client.events(sessionId)).status).toBe(404)
  }, 60_000)
})

describe("what Eve remembers", () => {
  const CAROL_ALPHA_FACT = "CAROL-ALPHA-FACT prefers Italian"
  const ALICE_FACT = "ALICE-PRIVATE-FACT works late"
  const ALPHA_TEAM = "ALPHA-TEAM-FACT standup at 9:30"
  const BETA_TEAM = "BETA-TEAM-FACT release on Fridays"

  beforeAll(async () => {
    // Carol reads her workspaces' team facts through a data role (H12); without one a person reads only their own.
    for (const [org, owner] of [
      [alpha, alice],
      [beta, bob],
    ] as const)
      await addDataRole(database.db, org, owner.userId, {
        kind: "person",
        subject: carol.userId,
        role: "Team reader",
        access: { "team-memory": "read" },
      })
    await addPersonalMemories(database.db, alpha, carol.userId, [
      { text: CAROL_ALPHA_FACT, category: "preferences", source: "you" },
    ])
    await addPersonalMemories(database.db, alpha, alice.userId, [
      { text: ALICE_FACT, category: "work", source: "you" },
    ])
    await addTeamMemory(
      database.db,
      alpha,
      { userId: alice.userId },
      {
        text: ALPHA_TEAM,
      }
    )
    await addTeamMemory(
      database.db,
      beta,
      { userId: bob.userId },
      {
        text: BETA_TEAM,
      }
    )
    await addTeamMemory(
      database.db,
      alpha,
      { agent: true },
      {
        text: "ALPHA-SUGGESTION not yet kept",
      }
    )
  })

  it("recalls a person's own facts and their workspace's, and no one else's", async () => {
    const { stream } = await chat(carol, "what do you remember?")
    expect(stream).toContain(CAROL_ALPHA_FACT)
    expect(stream).toContain(ALPHA_TEAM)
    expect(stream).not.toContain(ALICE_FACT)
    expect(stream).not.toContain(BETA_TEAM)
    expect(stream).not.toContain("ALPHA-SUGGESTION")
  }, 60_000)

  it("leaves a person's facts in the workspace they were saved in", async () => {
    await people.setActive(carol, beta)
    try {
      const { stream } = await chat(carol, "and in Beta?")
      expect(stream).toContain(BETA_TEAM)
      expect(stream).not.toContain(CAROL_ALPHA_FACT)
      expect(stream).not.toContain(ALPHA_TEAM)
    } finally {
      await people.setActive(carol, alpha)
    }
  }, 60_000)

  it("recalls only the team facts a person wrote when they have no data role", async () => {
    let erin = await people.signIn("erin@alpha.test")
    await people.addMember(alpha, erin)
    erin = await people.signIn("erin@alpha.test")
    await addTeamMemory(
      database.db,
      alpha,
      { userId: erin.userId },
      { text: "ERIN-TEAM-FACT owns billing" }
    )
    const { stream } = await chat(erin, "what does my team know?")
    expect(stream).toContain("ERIN-TEAM-FACT")
    expect(stream).not.toContain(ALPHA_TEAM)
  }, 60_000)

  it("never shows one workspace's team facts to another", async () => {
    const { stream } = await chat(bob, "what does my team know?")
    expect(stream).toContain(BETA_TEAM)
    expect(stream).not.toContain(ALPHA_TEAM)
    expect(stream).not.toContain(CAROL_ALPHA_FACT)
  }, 60_000)
})

describe("after sign-out", () => {
  it("the old cookie opens nothing", async () => {
    const frank = await people.signIn("frank@alpha.test")
    await people.addMember(alpha, frank)
    const signedIn = await people.signIn("frank@alpha.test")
    const { sessionId } = await chat(signedIn, "Frank's note")
    await people.signOut(signedIn)
    const client = asCaller(agent.base, signedIn.cookie)
    expect((await client.events(sessionId)).status).toBe(401)
    expect((await client.post("/session", { message: "hi" })).status).toBe(401)
  }, 60_000)
})
