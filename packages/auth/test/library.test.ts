import {
  addToLibrary,
  deleteFromLibrary,
  LibraryInputError,
  listLibrary,
  readLibraryFile,
  schema,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Library (F7): a workspace file is seen by its workspace only, a personal one by its person only. Two workspaces:
// Alpha (Alice, owner; Mia, member, also in Beta) and Beta (Bob, owner).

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

let alpha: string
let beta: string
let aliceId: string
let bobId: string
let miaId: string

beforeAll(async () => {
  ctx = await setup()
  const aliceCookie = await signIn("alice@example.com", "Alice Park")
  const bobCookie = await signIn("bob@example.com", "Bob Stone")
  await signIn("mia@example.com", "Mia Ross")
  alpha = await createWorkspace(aliceCookie, "Alpha")
  beta = await createWorkspace(bobCookie, "Beta")
  aliceId = (await getTenantCaller(
    ctx.auth,
    ctx.db,
    new Headers({ cookie: aliceCookie })
  ))!.userId
  bobId = (await getTenantCaller(
    ctx.auth,
    ctx.db,
    new Headers({ cookie: bobCookie })
  ))!.userId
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

const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

describe("library", () => {
  it("keeps workspace files in the workspace and personal files with their person", async () => {
    const shared = await addToLibrary(ctx.db, alpha, miaId, {
      name: "Q4 report.pdf",
      mimeType: "application/pdf",
      bytes: new TextEncoder().encode("%PDF-1.7"),
      scope: "workspace",
    })
    const own = await addToLibrary(ctx.db, alpha, miaId, {
      name: "Hero image.png",
      mimeType: "image/png",
      bytes: png,
      scope: "personal",
      byAgent: true,
      chat: { id: "chat-1", title: "Launch visuals" },
    })
    const names = async (o: string, u: string) =>
      (await listLibrary(ctx.db, o, u)).map((a) => a.name)
    expect(await names(alpha, miaId)).toEqual([
      "Hero image.png",
      "Q4 report.pdf",
    ])
    expect(await names(alpha, aliceId)).toEqual(["Q4 report.pdf"])
    expect(await names(beta, miaId)).toEqual([])
    expect(await names(beta, bobId)).toEqual([])
    // The bytes follow the same rule, whatever the id.
    expect((await readLibraryFile(ctx.db, alpha, miaId, own))?.bytes).toEqual(
      png
    )
    expect(await readLibraryFile(ctx.db, alpha, aliceId, own)).toBeNull()
    expect(await readLibraryFile(ctx.db, beta, bobId, shared)).toBeNull()
    expect(await readLibraryFile(ctx.db, beta, miaId, shared)).toBeNull()
    expect((await readLibraryFile(ctx.db, alpha, aliceId, shared))?.name).toBe(
      "Q4 report.pdf"
    )
    const [eveMade] = await listLibrary(ctx.db, alpha, miaId)
    expect(eveMade).toMatchObject({
      author: { kind: "agent" },
      chat: { title: "Launch visuals" },
      kind: "image",
      canDelete: true,
    })
    // Deleting: Bob never, Alice (owner) the workspace file but not Mia's own, Mia her own.
    expect(await deleteFromLibrary(ctx.db, beta, bobId, shared)).toBe(false)
    expect(await deleteFromLibrary(ctx.db, alpha, aliceId, own)).toBe(false)
    expect(await deleteFromLibrary(ctx.db, alpha, miaId, own)).toBe(true)
    expect(await deleteFromLibrary(ctx.db, alpha, aliceId, shared)).toBe(true)
    expect(await names(alpha, miaId)).toEqual([])
    await expect(
      addToLibrary(ctx.db, alpha, bobId, {
        name: "x.png",
        mimeType: "image/png",
        bytes: png,
        scope: "workspace",
      })
    ).rejects.toThrow()
  })

  it("refuses what it does not keep", async () => {
    const refused = async (input: {
      name?: string
      mimeType?: string
      bytes?: Uint8Array
    }) => {
      try {
        await addToLibrary(ctx.db, alpha, aliceId, {
          name: "file.png",
          mimeType: "image/png",
          bytes: png,
          scope: "workspace",
          ...input,
        })
      } catch (error) {
        return error instanceof LibraryInputError ? error.code : "other"
      }
      return null
    }
    expect(await refused({ mimeType: "application/x-msdownload" })).toBe("type")
    expect(await refused({ bytes: new Uint8Array(0) })).toBe("empty")
    expect(await refused({ bytes: new Uint8Array(4 * 1024 * 1024 + 1) })).toBe(
      "size"
    )
    expect(await refused({ name: "  " })).toBe("name")
  })
})
