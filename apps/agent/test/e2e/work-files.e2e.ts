import {
  addDataRole,
  createTask,
  getDrive,
  listLibrary,
  listTasks,
  readDriveCopy,
  uploadToDrive,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// Eve on the shared task list (T-16, E1), the library (F7) and the drive's working copy (E3): the real agent with a
// scripted mock model. Each tool acts only in the caller's workspace, and the task tools only on what the person's data
// role for tasks lets Eve see (H12).

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let people: ReturnType<typeof createPeople>
let alice: Person // owner of Alpha
let carol: Person // member of Alpha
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

beforeAll(async () => {
  database = await startDatabase()
  people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  carol = await people.signIn("carol@alpha.test")
  bob = await people.signIn("bob@beta.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  beta = await people.createWorkspace(bob, "Beta")
  await people.addMember(alpha, carol)
  await people.setActive(carol, alpha)
  agent = await startAgent({
    name: "work-files-eval",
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

describe("task tools (T-16)", () => {
  it("add a task for the person by default, and for a member by email", async () => {
    const mine = await approved(
      alice,
      call("add_task", { title: "Call the printer", due: "2027-01-10" })
    )
    expect(mine.text).toContain('"added":true')
    const forCarol = await approved(
      alice,
      call("add_task", { title: "Check the invoice", for: "carol@alpha.test" })
    )
    expect(forCarol.text).toContain('"added":true')
    const nobodyHere = await approved(
      alice,
      call("add_task", { title: "x", for: "bob@beta.test" })
    )
    expect(nobodyHere.text).toContain("Nobody in this workspace has that email")
    const tasks = await listTasks(database.db, alpha)
    expect(tasks.map((t) => [t.title, t.assignee])).toEqual(
      expect.arrayContaining([
        ["Call the printer", expect.objectContaining({ id: alice.userId })],
        ["Check the invoice", expect.objectContaining({ id: carol.userId })],
      ])
    )
    expect(tasks.every((t) => t.createdBy?.kind === "agent")).toBe(true)
    expect(await listTasks(database.db, beta)).toEqual([])
  }, 60_000)

  it("show only the person's own tasks without a data role, and all with one", async () => {
    const own = await chat(carol, call("list_tasks", {}))
    expect(own.text).toContain("Check the invoice")
    expect(own.text).not.toContain("Call the printer")
    await addDataRole(database.db, alpha, alice.userId, {
      kind: "person",
      subject: carol.userId,
      role: "Ops",
      access: { tasks: "read" },
    })
    const all = await chat(carol, call("list_tasks", {}))
    expect(all.text).toContain("Call the printer")
    // The chat draws the list as its task-list card (B15).
    expect(all.text).toContain('"ui":"task-list"')
    const other = await chat(bob, call("list_tasks", {}))
    expect(other.text).not.toContain("Call the printer")
  }, 60_000)

  it("change only a task the person may see, and never one of another workspace", async () => {
    const theirs = await createTask(
      database.db,
      beta,
      { userId: bob.userId },
      { title: "Beta secret" }
    )
    const blocked = await approved(
      alice,
      call("update_task", { id: theirs.id, status: "done" })
    )
    expect(blocked.text).toContain("No task you may see has that id")
    const [printer] = (await listTasks(database.db, alpha)).filter(
      (t) => t.title === "Call the printer"
    )
    const done = await approved(
      alice,
      call("update_task", { id: printer!.id, status: "done" })
    )
    expect(done.text).toContain('"changed":true')
    const after = await listTasks(database.db, alpha, "done")
    expect(after.map((t) => t.title)).toEqual(["Call the printer"])
    expect((await listTasks(database.db, beta, "open"))[0]?.status).toBe("open")
  }, 60_000)

  it("are not offered when the data role gives no tasks", async () => {
    await addDataRole(database.db, alpha, alice.userId, {
      kind: "person",
      subject: alice.userId,
      role: "No tasks",
      access: {},
    })
    const turn = await chat(alice, "TOOLS")
    expect(turn.text).not.toContain("list_tasks")
    expect(turn.text).not.toContain("add_task")
  }, 60_000)
})

describe("files Eve makes (F7)", () => {
  it("are kept in the library as Eve's, for the person unless they share them", async () => {
    const turn = await chat(
      carol,
      call("save_to_library", {
        name: "notes.md",
        format: "markdown",
        content: "# Notes",
      })
    )
    expect(turn.text).toContain('"saved":true')
    const shared = await chat(
      carol,
      call("save_to_library", {
        name: "team.csv",
        format: "csv",
        content: "a,b\n1,2",
        shareWithWorkspace: true,
      })
    )
    expect(shared.text).toContain('"scope":"workspace"')
    const carols = await listLibrary(database.db, alpha, carol.userId)
    expect(carols.map((f) => [f.name, f.scope, f.author?.kind])).toEqual(
      expect.arrayContaining([
        ["notes.md", "personal", "agent"],
        ["team.csv", "workspace", "agent"],
      ])
    )
    expect(carols.find((f) => f.name === "notes.md")?.chat?.id).toBe(
      turn.session.id
    )
    const alices = await listLibrary(database.db, alpha, alice.userId)
    expect(alices.map((f) => f.name)).toEqual(["team.csv"])
    expect(await listLibrary(database.db, beta, bob.userId)).toEqual([])
  }, 60_000)
})

describe("the drive's working copy (E3)", () => {
  it("reads the workspace's files and writes changes to Eve's copy only", async () => {
    await uploadToDrive(database.db, alpha, alice.userId, {
      name: "plan.md",
      mimeType: "text/markdown",
      bytes: new TextEncoder().encode("Plan v1"),
    })
    const read = await chat(
      alice,
      call("drive_files", { action: "read", name: "plan.md" })
    )
    expect(read.text).toContain("Plan v1")
    const write = await chat(
      alice,
      call("drive_files", {
        action: "write",
        name: "plan.md",
        content: "Plan v2",
        mimeType: "text/markdown",
      })
    )
    expect(write.text).toContain('"written":true')
    const drive = await getDrive(database.db, alpha)
    expect(drive.files.find((f) => f.name === "plan.md")?.state).toBe("changed")
    const copy = await readDriveCopy(database.db, alpha, "plan.md")
    expect(new TextDecoder().decode(copy!.bytes)).toBe("Plan v2")
    const other = await chat(
      bob,
      call("drive_files", { action: "read", name: "plan.md" })
    )
    expect(other.text).toContain("No file in the drive has that name")
    expect((await getDrive(database.db, beta)).files).toEqual([])
  }, 60_000)
})
