import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  schema,
  TaskInputError,
  updateTask,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller, type TenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// The workspace's task list (E1, and the agent's tools of T16 later) keeps each workspace's tasks to itself. The tenant
// is always the one the session names, read through getTenantCaller as the page and the agent read it. Two workspaces:
// Alpha (Alice, owner; Mia, member, who is also in Beta) and Beta (Bob, owner).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")

async function signIn(email: string, name: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  expect(response.status).toBe(200)
  return cookieOf(response)
}

async function createWorkspace(cookie: string, name: string) {
  const response = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name, slug: name.toLowerCase() },
      { cookie }
    )
  )
  expect(response.status).toBe(200)
  return ((await response.json()) as { id: string }).id
}

async function setActive(cookie: string, organizationId: string) {
  const response = await ctx.auth.handler(
    jsonPost("/organization/set-active", { organizationId }, { cookie })
  )
  expect(response.status).toBe(200)
}

const tenant = async (cookie: string) =>
  (await getTenantCaller(ctx.auth, ctx.db, new Headers({ cookie })))!

let alice: TenantCaller
let bob: TenantCaller
let aliceCookie: string
let miaCookie: string
let miaId: string
let alpha: string
let beta: string

beforeAll(async () => {
  ctx = await setup()
  aliceCookie = await signIn("alice@example.com", "Alice Park")
  const bobCookie = await signIn("bob@example.com", "Bob Stone")
  miaCookie = await signIn("mia@example.com", "Mia Ross")
  alpha = await createWorkspace(aliceCookie, "Alpha")
  beta = await createWorkspace(bobCookie, "Beta")
  alice = await tenant(aliceCookie)
  bob = await tenant(bobCookie)
  const [mia] = await ctx.db
    .select()
    .from(schema.user)
    .where(eq(schema.user.email, "mia@example.com"))
  miaId = mia!.id
  for (const organizationId of [alpha, beta])
    await ctx.db.insert(schema.member).values({
      id: `mia-${organizationId}`,
      organizationId,
      userId: miaId,
      role: "member",
      createdAt: new Date(),
    })
})

describe("tasks across workspaces", () => {
  it("lists only the caller's workspace", async () => {
    await createTask(
      ctx.db,
      alice.organizationId,
      { userId: alice.userId },
      { title: "Alpha roadmap" }
    )
    await createTask(
      ctx.db,
      bob.organizationId,
      { userId: bob.userId },
      { title: "Beta invoices" }
    )
    expect(
      (await listTasks(ctx.db, alice.organizationId)).map((t) => t.title)
    ).toEqual(["Alpha roadmap"])
    expect(
      (await listTasks(ctx.db, bob.organizationId)).map((t) => t.title)
    ).toEqual(["Beta invoices"])
  })

  it("does not find, change or delete another workspace's task by its id", async () => {
    const secret = await createTask(
      ctx.db,
      alpha,
      { userId: alice.userId },
      { title: "Alpha secret" }
    )
    expect(await getTask(ctx.db, bob.organizationId, secret.id)).toBeNull()
    expect(
      await updateTask(ctx.db, bob.organizationId, secret.id, {
        title: "Taken",
        status: "done",
      })
    ).toBeNull()
    expect(await deleteTask(ctx.db, bob.organizationId, secret.id)).toBe(false)
    expect(await getTask(ctx.db, alpha, secret.id)).toMatchObject({
      title: "Alpha secret",
      status: "open",
    })
  })

  it("assigns only to people of the same workspace, so no other workspace's name shows", async () => {
    await expect(
      createTask(
        ctx.db,
        beta,
        { userId: bob.userId },
        { title: "Ask Alice", assignee: { userId: alice.userId } }
      )
    ).rejects.toThrow(TaskInputError)
    const own = await createTask(
      ctx.db,
      beta,
      { userId: bob.userId },
      { title: "Mine" }
    )
    await expect(
      updateTask(ctx.db, beta, own.id, { assignee: { userId: alice.userId } })
    ).rejects.toThrow(TaskInputError)
    expect(
      (await updateTask(ctx.db, beta, own.id, { assignee: { userId: miaId } }))
        ?.assignee
    ).toEqual({
      kind: "person",
      id: miaId,
      name: "Mia Ross",
    })
  })

  it("follows the session's active workspace for a person in two", async () => {
    await setActive(miaCookie, alpha)
    const inAlpha = await tenant(miaCookie)
    expect(inAlpha.organizationId).toBe(alpha)
    await createTask(
      ctx.db,
      inAlpha.organizationId,
      { userId: inAlpha.userId },
      { title: "Written in Alpha" }
    )
    await setActive(miaCookie, beta)
    const inBeta = await tenant(miaCookie)
    expect(inBeta.organizationId).toBe(beta)
    const titles = (await listTasks(ctx.db, inBeta.organizationId)).map(
      (t) => t.title
    )
    expect(titles).not.toContain("Written in Alpha")
    expect(titles).not.toContain("Alpha secret")
  })

  it("is gone with its workspace", async () => {
    const cookie = await signIn("gil@example.com", "Gil Ward")
    const gamma = await createWorkspace(cookie, "Gamma")
    const gil = await tenant(cookie)
    await createTask(
      ctx.db,
      gamma,
      { userId: gil.userId },
      { title: "Gamma only" }
    )
    await ctx.db
      .delete(schema.organization)
      .where(eq(schema.organization.id, gamma))
    expect(await listTasks(ctx.db, gamma)).toEqual([])
    expect(
      await ctx.db
        .select()
        .from(schema.task)
        .where(eq(schema.task.organizationId, gamma))
    ).toEqual([])
  })
})

describe("tasks in a workspace", () => {
  it("records who added a task and whom it is for, person or agent", async () => {
    const mine = await createTask(
      ctx.db,
      alpha,
      { userId: alice.userId },
      { title: "Call the printer" }
    )
    expect(mine).toMatchObject({
      status: "open",
      dueOn: null,
      assignee: { kind: "person", id: alice.userId, name: "Alice Park" },
      createdBy: { kind: "person", id: alice.userId, name: "Alice Park" },
    })
    const agents = await createTask(
      ctx.db,
      alpha,
      { agent: true },
      { title: "Watch the price", assignee: "agent" }
    )
    expect(agents).toMatchObject({
      assignee: { kind: "agent" },
      createdBy: { kind: "agent" },
    })
    const nobody = await createTask(
      ctx.db,
      alpha,
      { agent: true },
      { title: "Someone check the lease" }
    )
    expect(nobody.assignee).toBeNull()
  })

  it("marks done and open again, with the time it was finished", async () => {
    const t = await createTask(
      ctx.db,
      alpha,
      { userId: alice.userId },
      { title: "Send the deck" }
    )
    const done = await updateTask(ctx.db, alpha, t.id, { status: "done" })
    expect(done?.status).toBe("done")
    expect(done?.completedAt).toBeInstanceOf(Date)
    const reopened = await updateTask(ctx.db, alpha, t.id, { status: "open" })
    expect(reopened).toMatchObject({ status: "open", completedAt: null })
  })

  it("refuses an empty or long title, a day that does not exist, long notes", async () => {
    const actor = { userId: alice.userId }
    for (const [input, code] of [
      [{ title: "   " }, "title"],
      [{ title: "x".repeat(201) }, "title"],
      [{ title: "Pay rent", dueOn: "2026-02-30" }, "dueOn"],
      [{ title: "Pay rent", dueOn: "tomorrow" }, "dueOn"],
      [{ title: "Pay rent", notes: "x".repeat(2001) }, "notes"],
    ] as const)
      await expect(
        createTask(ctx.db, alpha, actor, input)
      ).rejects.toMatchObject({ code })
    expect(
      (
        await createTask(ctx.db, alpha, actor, {
          title: "  Pay   rent ",
          dueOn: "2028-02-29",
        })
      ).title
    ).toBe("Pay rent")
  })

  it("lists open tasks by day, undated after them, then the finished ones", async () => {
    const cookie = await signIn("ora@example.com", "Ora Lind")
    const delta = await createWorkspace(cookie, "Delta")
    const ora = { userId: (await tenant(cookie)).userId }
    await createTask(ctx.db, delta, ora, { title: "No day" })
    await createTask(ctx.db, delta, ora, {
      title: "Later",
      dueOn: "2027-03-01",
    })
    await createTask(ctx.db, delta, ora, {
      title: "Sooner",
      dueOn: "2027-01-10",
    })
    const finished = await createTask(ctx.db, delta, ora, {
      title: "Finished",
      dueOn: "2026-01-01",
    })
    await updateTask(ctx.db, delta, finished.id, { status: "done" })
    expect((await listTasks(ctx.db, delta)).map((t) => t.title)).toEqual([
      "Sooner",
      "Later",
      "No day",
      "Finished",
    ])
    expect(
      (await listTasks(ctx.db, delta, "open")).map((t) => t.title)
    ).toEqual(["Sooner", "Later", "No day"])
    expect(
      (await listTasks(ctx.db, delta, "done")).map((t) => t.title)
    ).toEqual(["Finished"])
  })
})
