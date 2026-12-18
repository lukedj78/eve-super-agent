import {
  addRepoNote,
  addRepository,
  deleteRepoNote,
  listRepoNotes,
  listRepositories,
  RepoInputError,
  repositoryName,
  schema,
  updateRepoNote,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Repository memory (F9): repositories by their GitHub name, once per workspace; notes of four kinds with where they
// came from; another workspace neither sees nor changes them. Two workspaces: Alpha (Alice) and Beta (Bob).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

async function signIn(email: string, name: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  expect(response.status).toBe(200)
  return response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")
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

const idOf = async (email: string) =>
  (
    await ctx.db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, email))
  )[0]!.id

let alpha: string
let beta: string
let alice: string

beforeAll(async () => {
  ctx = await setup()
  alpha = await createWorkspace(
    await signIn("alice@example.com", "Alice Park"),
    "Alpha"
  )
  beta = await createWorkspace(
    await signIn("bob@example.com", "Bob Stone"),
    "Beta"
  )
  alice = await idOf("alice@example.com")
})

describe("repository memory", () => {
  it("keeps GitHub names, once per workspace", async () => {
    expect(repositoryName("https://github.com/Acme/web-app.git")).toBe(
      "Acme/web-app"
    )
    expect(repositoryName("acme")).toBeNull()
    expect(repositoryName("acme/..")).toBeNull()
    const repo = await addRepository(ctx.db, alpha, alice, "Acme/web-app")
    await expect(
      addRepository(ctx.db, alpha, alice, "acme/WEB-APP")
    ).rejects.toBeInstanceOf(RepoInputError)
    await addRepository(ctx.db, beta, alice, "acme/web-app")
    expect(await listRepositories(ctx.db, alpha)).toEqual([repo])
  })

  it("keeps notes per repository, for its workspace only", async () => {
    const [repo] = await listRepositories(ctx.db, alpha)
    const id = await addRepoNote(
      ctx.db,
      alpha,
      repo!.id,
      { userId: alice },
      { kind: "build", text: " Run  pnpm test before a PR ", source: "PR #412" }
    )
    expect(id).toBeTruthy()
    await expect(
      addRepoNote(
        ctx.db,
        alpha,
        repo!.id,
        { userId: alice },
        {
          kind: "lore",
          text: "x",
        }
      )
    ).rejects.toBeInstanceOf(RepoInputError)
    expect(
      await addRepoNote(
        ctx.db,
        beta,
        repo!.id,
        { userId: alice },
        {
          kind: "style",
          text: "Not here",
        }
      )
    ).toBeNull()
    expect(await listRepoNotes(ctx.db, beta, repo!.id)).toBeNull()
    expect(
      await updateRepoNote(ctx.db, beta, id!, { kind: "style", text: "No" })
    ).toBe(false)
    expect(await deleteRepoNote(ctx.db, beta, id!)).toBe(false)
    expect(
      await updateRepoNote(ctx.db, alpha, id!, {
        kind: "gotcha",
        text: "Tests need the database up",
        source: "",
      })
    ).toBe(true)
    expect(await listRepoNotes(ctx.db, alpha, repo!.id)).toMatchObject([
      {
        kind: "gotcha",
        text: "Tests need the database up",
        source: "",
        author: { kind: "person", name: "Alice Park" },
      },
    ])
    expect(await deleteRepoNote(ctx.db, alpha, id!)).toBe(true)
    expect(await listRepoNotes(ctx.db, alpha, repo!.id)).toEqual([])
  })
})
