import {
  addDataRole,
  addDocument,
  createPage,
  createSchedule,
  createSkill,
  getContentDraft,
  getInvestigation,
  getSkill,
  latestScheduleRun,
  indexDocument,
  type KnowledgeReader,
  listPersonalMemories,
  listProposals,
  listTeamMemories,
  saveMemorySettings,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { skillKey } from "../../agent/lib/skills.ts"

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

describe("knowledge tools", () => {
  let carol: Person // member of Alpha, with a grant to one restricted document
  let dave: Person // member of Alpha, no grants
  // Both read the workspace's documents and wiki through a data role (H12); without one a person reads only their own.
  const OPEN = "ZEBRA-OPEN handbook: deploys happen on Tuesdays"
  const SECRET_PLAN = "ZEBRA-RESTRICTED salary bands for next year"
  const BETA_DOC = "ZEBRA-BETA roadmap of the other workspace"

  beforeAll(async () => {
    carol = await people.signIn("carol@alpha.test")
    dave = await people.signIn("dave@alpha.test")
    await people.addMember(alpha, carol)
    await people.addMember(alpha, dave)
    carol = await people.signIn("carol@alpha.test")
    dave = await people.signIn("dave@alpha.test")
    for (const person of [carol, dave])
      await addDataRole(database.db, alpha, alice.userId, {
        kind: "person",
        subject: person.userId,
        role: "Knowledge reader",
        access: { documents: "read", wiki: "read" },
      })
    const owner: KnowledgeReader = {
      organizationId: alpha,
      userId: alice.userId,
      role: "owner",
    }
    const open = await addDocument(database.db, owner, {
      title: "Handbook",
      kind: "text",
      content: OPEN,
    })
    const restricted = await addDocument(database.db, owner, {
      title: "Salaries",
      kind: "text",
      content: SECRET_PLAN,
      visibility: "restricted",
    })
    const { setAccess } = await import("@eve-super-agent/db")
    await setAccess(
      database.db,
      owner,
      { documentId: restricted.id },
      { visibility: "restricted", userIds: [carol.userId] }
    )
    const other = await addDocument(
      database.db,
      { organizationId: beta, userId: bob.userId, role: "owner" },
      { title: "Beta roadmap", kind: "text", content: BETA_DOC }
    )
    for (const [org, id] of [
      [alpha, open.id],
      [alpha, restricted.id],
      [beta, other.id],
    ] as const)
      expect(await indexDocument(database.db, org, id, null)).toMatchObject({
        ok: true,
      })
    await createPage(database.db, owner, {
      title: "Deploys",
      body: "We ship on Tuesdays. See the Handbook.",
    })
    await createPage(database.db, owner, {
      title: "Handbook",
      body: "Start here.",
    })
  }, 60_000)

  it("cite only the documents the person may open, in their workspace", async () => {
    const asCarol = await chat(
      carol,
      call("search_knowledge", { question: "zebra" })
    )
    expect(asCarol.text).toContain("ZEBRA-OPEN")
    expect(asCarol.text).toContain("ZEBRA-RESTRICTED")
    expect(asCarol.text).toContain("/knowledge/documents/")
    expect(asCarol.text).not.toContain("ZEBRA-BETA")
    const asDave = await chat(
      dave,
      call("search_knowledge", { question: "zebra" })
    )
    expect(asDave.text).toContain("ZEBRA-OPEN")
    expect(asDave.text).not.toContain("ZEBRA-RESTRICTED")
    expect(asDave.text).not.toContain("ZEBRA-BETA")
    const asBob = await chat(
      bob,
      call("search_knowledge", { question: "zebra" })
    )
    expect(asBob.text).toContain("ZEBRA-BETA")
    expect(asBob.text).not.toContain("ZEBRA-OPEN")
  }, 60_000)

  it("follow the person's data role: their own documents without one, none where it says so", async () => {
    let erin = await people.signIn("erin@alpha.test")
    let frank = await people.signIn("frank@alpha.test")
    await people.addMember(alpha, erin)
    await people.addMember(alpha, frank)
    erin = await people.signIn("erin@alpha.test")
    frank = await people.signIn("frank@alpha.test")
    const mine = await addDocument(
      database.db,
      { organizationId: alpha, userId: erin.userId, role: "member" },
      { title: "Erin notes", kind: "text", content: "ZEBRA-ERIN my notes" }
    )
    await indexDocument(database.db, alpha, mine.id, null)
    await addDataRole(database.db, alpha, alice.userId, {
      kind: "person",
      subject: frank.userId,
      role: "No knowledge",
      access: { documents: "none", wiki: "none" },
    })
    const asErin = await chat(
      erin,
      call("search_knowledge", { question: "zebra" })
    )
    expect(asErin.text).toContain("ZEBRA-ERIN")
    expect(asErin.text).not.toContain("ZEBRA-OPEN")
    const wiki = await chat(erin, call("read_wiki_page", { page: "Deploys" }))
    expect(wiki.text).not.toContain("We ship on Tuesdays")
    for (const message of [
      call("search_knowledge", { question: "zebra" }),
      call("read_wiki_page", { page: "Deploys" }),
    ]) {
      const asFrank = await chat(frank, message)
      expect(asFrank.text).not.toContain("ZEBRA-")
      expect(asFrank.text).not.toContain("We ship on Tuesdays")
    }
  }, 90_000)

  it("read a wiki page of the workspace by its title, and not another workspace's", async () => {
    const read = await chat(dave, call("read_wiki_page", { page: "Deploys" }))
    expect(read.text).toContain("We ship on Tuesdays")
    const elsewhere = await chat(
      bob,
      call("read_wiki_page", { page: "Deploys" })
    )
    expect(elsewhere.text).not.toContain("We ship on Tuesdays")
  }, 60_000)

  it("propose a page only after the person's yes, and change nothing until a reviewer decides", async () => {
    const turn = await chat(
      dave,
      call("propose_wiki_page", {
        title: "Release checklist",
        body: "1. Tag. 2. Ship on Tuesday. See [[Deploys]].",
      })
    )
    expect(turn.text).toContain("Propose a new wiki page “Release checklist”")
    const owner = { organizationId: alpha, userId: alice.userId, role: "owner" }
    expect(await listProposals(database.db, owner, null)).toEqual([])
    await answer(turn, "approve")
    const proposals = await listProposals(database.db, owner, null)
    expect(proposals.map((p) => [p.kind, p.title])).toEqual([
      ["new_page", "Release checklist"],
    ])
    const betaOwner = {
      organizationId: beta,
      userId: bob.userId,
      role: "owner",
    }
    expect(await listProposals(database.db, betaOwner)).toEqual([])
  }, 60_000)

  it("cannot propose an edit to another workspace's page", async () => {
    const turn = await chat(
      bob,
      call("propose_wiki_page", {
        title: "Deploys",
        body: "Overwritten from Beta",
        page: "Deploys",
      })
    )
    const after = await answer(turn, "approve")
    expect(after).toContain("No page you may open has that name.")
    const owner = { organizationId: alpha, userId: alice.userId, role: "owner" }
    expect(
      (await listProposals(database.db, owner)).filter((p) => p.kind === "edit")
    ).toEqual([])
  }, 60_000)

  it("suggest links to pages a page mentions, as proposals", async () => {
    const turn = await chat(
      dave,
      call("suggest_wiki_links", { page: "Deploys" })
    )
    expect(turn.text).toContain('\\"pending\\":1')
  }, 60_000)

  it("are left out for a workspace that turned them off", async () => {
    const { saveTenantSettings } = await import("@eve-super-agent/db")
    await saveTenantSettings(database.db, beta, bob.userId, {
      disabledTools: ["search_knowledge"],
    })
    const turn = await chat(
      bob,
      call("search_knowledge", { question: "zebra" })
    )
    expect(turn.text).not.toContain("ZEBRA-BETA")
  }, 60_000)
})

describe("scheduled runs", () => {
  const runNow = (person: Person | null, id: string) =>
    fetch(`${agent.base}/eve/v1/schedules/${id}/run`, {
      method: "POST",
      headers: person ? { cookie: person.cookie } : {},
    })

  async function waitForRun(person: Person, organizationId: string) {
    const deadline = Date.now() + 30_000
    for (;;) {
      const run = await latestScheduleRun(
        database.db,
        organizationId,
        person.userId
      )
      if (run) return run
      if (Date.now() > deadline) throw new Error("no run recorded")
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  }

  it("run now as the schedule's own person, and keep the result for the page", async () => {
    const schedule = await createSchedule(database.db, beta, bob.userId, {
      task: "Say hello to the team",
      repeat: "daily",
      time: "08:00",
      timeZone: "Europe/Rome",
      deliver: "chat",
      askFirst: true,
    })
    expect((await runNow(null, schedule.id)).status).toBe(401)
    expect((await runNow(alice, schedule.id)).status).toBe(404)
    const started = await runNow(bob, schedule.id)
    expect(started.status).toBe(202)
    const run = await waitForRun(bob, beta)
    expect(run).toMatchObject({ scheduleId: schedule.id, status: "done" })
    expect(run.output.join(" ")).toContain("results:")
    expect(await latestScheduleRun(database.db, alpha, alice.userId)).toBeNull()
  }, 60_000)

  it("stop and wait for the person when a step needs their yes", async () => {
    await saveMemorySettings(database.db, alpha, alice.userId, {
      save: true,
      askFirst: true,
    })
    const schedule = await createSchedule(database.db, alpha, alice.userId, {
      task: call("memory__remember", {
        text: "Alice reviews metrics on Mondays",
        category: "work",
      }),
      repeat: "weekly",
      day: "mon",
      time: "08:00",
      timeZone: "Europe/Rome",
      deliver: "chat",
      askFirst: true,
    })
    expect((await runNow(alice, schedule.id)).status).toBe(202)
    const run = await waitForRun(alice, alpha)
    expect(run).toMatchObject({ scheduleId: schedule.id, status: "waiting" })
    expect(run.question?.text).toContain("Alice reviews metrics on Mondays")
    expect(run.question?.options.length).toBeGreaterThan(0)
    // Nothing was saved while the run waits.
    const texts = (
      await listPersonalMemories(database.db, alpha, alice.userId)
    ).map((m) => m.text)
    expect(texts).not.toContain("Alice reviews metrics on Mondays")
  }, 60_000)
})

describe("skills", () => {
  let key: string
  let skillId: string

  beforeAll(async () => {
    const created = await createSkill(
      database.db,
      alpha,
      { userId: alice.userId },
      {
        name: "Weekly report",
        summary: "How Alpha writes the weekly report.",
        trigger: "Someone asks for the weekly report.",
        steps: ["ALPHA-STEP pull the metrics", "Write three lines"],
      }
    )
    skillId = created.id
    key = skillKey({ id: created.id, name: created.name })
    await createSkill(
      database.db,
      alpha,
      { userId: alice.userId },
      {
        name: "Draft only",
        summary: "Not ready.",
        trigger: "Never.",
        steps: ["DRAFT-STEP"],
        status: "draft",
      }
    )
  })

  it("load the workspace's own active skill, and no other workspace's", async () => {
    const mine = await chat(alice, call("eve__skill", { name: key }))
    expect(mine.text).toContain("ALPHA-STEP pull the metrics")
    const theirs = await chat(bob, call("eve__skill", { name: key }))
    expect(theirs.text).not.toContain("ALPHA-STEP")
  }, 60_000)

  it("leave drafts out", async () => {
    const turn = await chat(alice, call("eve__skill", { name: "draft-only-x" }))
    expect(turn.text).not.toContain("DRAFT-STEP")
  }, 60_000)

  it("propose a new version only after a yes, and change nothing until an admin keeps it", async () => {
    const turn = await chat(
      alice,
      call("propose_skill_update", {
        skill: "Weekly report",
        summary: "How Alpha writes the weekly report.",
        trigger: "Someone asks for the weekly report.",
        steps: ["Pull the metrics", "Write three lines", "Post to #team"],
        note: "Adds where it goes.",
      })
    )
    expect(turn.text).toContain("Propose a new version of “Weekly report”")
    await answer(turn, "approve")
    const record = await getSkill(database.db, alpha, skillId)
    expect(record?.currentVersion).toBe(1)
    expect(record?.proposal?.steps).toContain("Post to #team")
    expect(record?.proposal?.author).toEqual({ kind: "agent" })
  }, 60_000)

  it("cannot propose to another workspace's skill", async () => {
    const turn = await chat(
      bob,
      call("propose_skill_update", {
        skill: "Weekly report",
        summary: "x",
        trigger: "x",
        steps: ["x"],
        note: "x",
      })
    )
    const after = await answer(turn, "approve")
    expect(after).toContain("This workspace has no such skill.")
  }, 60_000)
})

describe("cards in the reply (B9)", () => {
  it("draw figures Eve has as the card they ask for, without asking", async () => {
    const card = {
      ui: "statistics",
      title: "This week",
      period: "8 to 14 December",
      figures: [
        {
          label: "Orders",
          value: "128",
          delta: "+12%",
          note: "Against last week",
          trend: "up",
          tone: "positive",
        },
      ],
    }
    const turn = await chat(alice, call("show_card", { card }))
    expect(turn.result.interactions).toHaveLength(0)
    expect(turn.text).toContain('"ui":"statistics"')
    expect(turn.text).toContain("The card is shown in the chat.")
  }, 60_000)

  it("refuse a card missing what it needs", async () => {
    const turn = await chat(
      alice,
      call("show_card", { card: { ui: "statistics", title: "This week" } })
    )
    expect(turn.text).not.toContain("The card is shown in the chat.")
  }, 60_000)
})

describe("investigations and drafts kept on their pages (E6, E8)", () => {
  it("keep an investigation as it runs, with when each source first answered, in the asker's workspace", async () => {
    const started = await chat(
      alice,
      call("save_investigation", {
        question: "Why did signups drop on December 9?",
        status: "running",
        planned: 2,
        steps: [{ title: "Read the sign-up logs", status: "running" }],
        evidence: [
          {
            source: "Sign-up service logs",
            kind: "logs",
            finding: "312 bounced verification emails",
            state: "supports",
          },
        ],
      })
    )
    expect(started.result.interactions).toHaveLength(0)
    const id = started.text.match(/\/investigate\/([0-9a-f-]{36})/)?.[1]
    expect(id).toBeTruthy()
    const first = await getInvestigation(database.db, alpha, id!)
    expect(first).toMatchObject({ status: "running", place: "web", planned: 2 })
    expect(first!.askedBy).toBe(alice.userId)
    const firstAt = first!.evidence[0]!.at

    await chat(
      alice,
      call("save_investigation", {
        id,
        question: "Why did signups drop on December 9?",
        status: "done",
        steps: [{ title: "Read the sign-up logs", status: "done" }],
        evidence: [
          {
            source: "Sign-up service logs",
            kind: "logs",
            finding: "312 bounced verification emails",
            state: "supports",
          },
          {
            source: "Product analytics",
            kind: "analytics",
            finding: "Did not answer within 60 s",
            state: "no-answer",
          },
        ],
        conclusion: {
          text: "The mail provider bounced verification emails.",
          confidence: "high",
          next: "Resend the bounced emails.",
        },
      })
    )
    const done = await getInvestigation(database.db, alpha, id!)
    expect(done).toMatchObject({
      status: "done",
      conclusion: { confidence: "high" },
    })
    expect(done!.evidence.map((item) => item.state)).toEqual([
      "supports",
      "no-answer",
    ])
    expect(done!.evidence[0]!.at).toBe(firstAt)

    // Another workspace cannot reach it by its id.
    const other = await chat(
      bob,
      call("save_investigation", {
        id,
        question: "Taken over",
        status: "done",
      })
    )
    expect(other.text).toContain("No investigation has that id.")
    expect(await getInvestigation(database.db, beta, id!)).toBeNull()
  }, 120_000)

  it("keep a draft with its review, and a revision as the next version", async () => {
    const first = await chat(
      alice,
      call("save_draft", {
        title: "Introducing Studio 2.0",
        kind: "Blog post",
        style: "Announcement",
        body: [
          { kind: "paragraph", text: "The best editor in the industry." },
        ],
        review: {
          outcome: "revise",
          summary: "One claim needs a source.",
          findings: [
            {
              rule: "Claims need a source",
              quote: "the best editor in the industry",
              fix: "Name the benchmark.",
              severity: "high",
            },
          ],
          passed: ["No jargon"],
        },
      })
    )
    expect(first.result.interactions).toHaveLength(0)
    const id = first.text.match(/\/content\/([0-9a-f-]{36})/)?.[1]
    expect(id).toBeTruthy()
    expect(await getContentDraft(database.db, alpha, id!)).toMatchObject({
      version: 1,
      createdBy: alice.userId,
      verdict: { outcome: "revise" },
    })

    await chat(
      alice,
      call("save_draft", {
        id,
        title: "Introducing Studio 2.0",
        kind: "Blog post",
        style: "Announcement",
        body: [{ kind: "paragraph", text: "Opens large files in a second." }],
        review: null,
      })
    )
    expect(await getContentDraft(database.db, alpha, id!)).toMatchObject({
      version: 2,
      verdict: null,
      reviewFailed: true,
      body: [{ kind: "paragraph", text: "Opens large files in a second." }],
    })
  }, 120_000)
})
