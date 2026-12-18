import {
  createSkill,
  deleteSkill,
  editSkill,
  getSkill,
  listSkills,
  reviewSkillProposal,
  rollbackSkill,
  SkillInputError,
} from "@eve-super-agent/db"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller, type TenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Skills and runbooks (F4): a skill and every version of it stay in their workspace, and a version is never rewritten.
// The tenant is always the one the session names, read through getTenantCaller as the pages read it. Two workspaces:
// Alpha (Alice, owner) and Beta (Bob, owner).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx
let alice: TenantCaller
let bob: TenantCaller

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")

async function owner(email: string, name: string, workspace: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const signedIn = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  const cookie = cookieOf(signedIn)
  const created = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name: workspace, slug: workspace.toLowerCase() },
      { cookie }
    )
  )
  expect(created.status).toBe(200)
  return (await getTenantCaller(ctx.auth, ctx.db, new Headers({ cookie })))!
}

const report = {
  name: "Weekly metrics report",
  summary: "The numbers the sales team reads every Friday.",
  trigger: "Someone asks for the weekly report or the Friday numbers.",
  steps: ["Read the dashboard", "Compare with last week", "Post to #sales"],
}

/** What an edit sends: the name stays as it is. */
const { name: _name, ...body } = report

beforeAll(async () => {
  ctx = await setup()
  alice = await owner("alice@example.com", "Alice Park", "Alpha")
  bob = await owner("bob@example.com", "Bob Stone", "Beta")
})

describe("skills", () => {
  it("stay in their workspace, whatever the id", async () => {
    const mine = await createSkill(
      ctx.db,
      alice.organizationId,
      { userId: alice.userId },
      { ...report, name: "Release checklist" }
    )
    const other = bob.organizationId
    expect(await listSkills(ctx.db, other)).toEqual([])
    expect(await getSkill(ctx.db, other, mine.id)).toBeNull()
    expect(
      await editSkill(
        ctx.db,
        other,
        mine.id,
        { agent: true },
        {
          ...report,
          note: "Hijack",
        }
      )
    ).toBeNull()
    expect(await rollbackSkill(ctx.db, other, mine.id, 1)).toBeNull()
    expect(await reviewSkillProposal(ctx.db, other, mine.id, true)).toBeNull()
    expect(await deleteSkill(ctx.db, other, mine.id)).toBe(false)
    expect(await getSkill(ctx.db, alice.organizationId, mine.id)).toMatchObject(
      { name: "Release checklist", currentVersion: 1 }
    )
    // A person of another workspace cannot write in this one.
    await expect(
      createSkill(ctx.db, alice.organizationId, { userId: bob.userId }, report)
    ).rejects.toThrow()
  })

  it("keep every version: an edit adds one, a rollback points back", async () => {
    const org = alice.organizationId
    const created = await createSkill(
      ctx.db,
      org,
      { userId: alice.userId },
      report
    )
    expect(created).toMatchObject({ currentVersion: 1, status: "active" })
    expect(created.current.author).toMatchObject({
      kind: "person",
      name: "Alice Park",
    })
    const edited = await editSkill(
      ctx.db,
      org,
      created.id,
      { userId: alice.userId },
      {
        ...report,
        steps: [...report.steps, "Tag the account owners"],
        note: "Tag the owners",
      }
    )
    expect(edited).toMatchObject({ currentVersion: 2 })
    expect(edited!.current.steps).toHaveLength(4)
    const back = await rollbackSkill(ctx.db, org, created.id, 1)
    expect(back!.currentVersion).toBe(1)
    expect(back!.current.steps).toHaveLength(3)
    expect(back!.versions.map((v) => v.version)).toEqual([2, 1])
    await expect(rollbackSkill(ctx.db, org, created.id, 9)).rejects.toThrow(
      SkillInputError
    )
  })

  it("hold the agent's change as a proposal until someone keeps it", async () => {
    const org = alice.organizationId
    const { id } = await createSkill(
      ctx.db,
      org,
      { userId: alice.userId },
      {
        ...body,
        name: "Customer refund reply",
      }
    )
    const first = await editSkill(
      ctx.db,
      org,
      id,
      { agent: true },
      {
        ...body,
        note: "Shorter steps",
      }
    )
    expect(first).toMatchObject({ currentVersion: 1 })
    expect(first!.proposal).toMatchObject({
      version: 2,
      author: { kind: "agent" },
    })
    expect(
      (await listSkills(ctx.db, org)).find((s) => s.id === id)?.proposed
    ).toBe(true)
    // A newer proposal replaces the one waiting.
    const second = await editSkill(
      ctx.db,
      org,
      id,
      { agent: true },
      {
        ...body,
        note: "Even shorter",
      }
    )
    expect(second!.proposal).toMatchObject({ version: 3, note: "Even shorter" })
    const kept = await reviewSkillProposal(ctx.db, org, id, true)
    expect(kept).toMatchObject({ currentVersion: 3, proposal: null })
    expect(kept!.versions.map((v) => v.version)).toEqual([3, 1])
    await editSkill(
      ctx.db,
      org,
      id,
      { agent: true },
      { ...body, note: "Again" }
    )
    const declined = await reviewSkillProposal(ctx.db, org, id, false)
    expect(declined).toMatchObject({ currentVersion: 3, proposal: null })
  })

  it("refuse a duplicate name, empty steps and long text", async () => {
    const org = alice.organizationId
    const by = { userId: alice.userId }
    const refused = async (promise: Promise<unknown>) =>
      ((await promise.catch((e: unknown) => e)) as SkillInputError).code
    expect(
      await refused(
        createSkill(ctx.db, org, by, {
          ...report,
          name: "weekly METRICS report",
        })
      )
    ).toBe("duplicate")
    expect(
      await refused(createSkill(ctx.db, org, by, { ...report, name: " " }))
    ).toBe("name")
    expect(
      await refused(
        createSkill(ctx.db, org, by, { ...report, name: "Empty", steps: [" "] })
      )
    ).toBe("steps")
    expect(
      await refused(
        createSkill(ctx.db, org, by, {
          ...report,
          name: "Long",
          summary: "x".repeat(501),
        })
      )
    ).toBe("summary")
  })
})
