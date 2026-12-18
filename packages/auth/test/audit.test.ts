import {
  getApprovalPolicy,
  getApprovalRequest,
  markApprovalApproved,
  recordAgentAction,
  recordApprovalRequest,
  getAuditEvent,
  getEnabledModules,
  listAudit,
  markAuditUndone,
  recordAudit,
  schema,
  setApprovalRule,
  setApprovalSetting,
  setModule,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Modules (H2), the approval policy (H4) and the audit trail (H5): a workspace's switches, rules and events stay in
// that workspace; an event is undone
// once; a sign-in shows in every workspace of the person. Two workspaces: Alpha (Alice, owner; Mia, member, also in
// Beta) and Beta (Bob, owner).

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

describe("modules", () => {
  it("starts every optional module off and keeps each workspace's switches apart", async () => {
    expect(await getEnabledModules(ctx.db, alpha)).toEqual([])
    expect(await setModule(ctx.db, alpha, aliceId, "voice", true)).toBe(true)
    expect(await setModule(ctx.db, alpha, aliceId, "browser", true)).toBe(true)
    expect(await setModule(ctx.db, alpha, aliceId, "voice", true)).toBe(false)
    expect(await getEnabledModules(ctx.db, alpha)).toEqual(["browser", "voice"])
    expect(await getEnabledModules(ctx.db, beta)).toEqual([])
    expect(await setModule(ctx.db, alpha, aliceId, "browser", false)).toBe(true)
    expect(await getEnabledModules(ctx.db, alpha)).toEqual(["voice"])
    await expect(
      setModule(ctx.db, alpha, aliceId, "chat" as never, false)
    ).rejects.toThrow()
  })
})

describe("audit trail", () => {
  it("records sign-ins in every workspace of the person", async () => {
    await signIn("mia@example.com", "Mia Ross")
    for (const organizationId of [alpha, beta]) {
      const signins = (await listAudit(ctx.db, organizationId, null)).filter(
        (e) => e.kind === "signin" && e.actorId === miaId
      )
      expect(signins.length).toBeGreaterThan(0)
      expect(signins[0]!.actorName).toBe("Mia Ross")
    }
  })

  it("lists and undoes an event only inside its workspace, and only once", async () => {
    const id = await recordAudit(ctx.db, alpha, {
      actorId: aliceId,
      actorName: "Alice Park",
      action: "module.on",
      area: "capabilities",
      params: { module: "voice" },
      undo: { type: "module", module: "voice", on: "false" },
    })
    const never = await recordAudit(ctx.db, alpha, {
      actorId: aliceId,
      actorName: "Alice Park",
      action: "member.removed",
      area: "members",
      params: { name: "Sam" },
    })
    expect((await listAudit(ctx.db, alpha, null)).map((e) => e.id)).toContain(
      id
    )
    expect(
      (await listAudit(ctx.db, beta, null)).map((e) => e.id)
    ).not.toContain(id)
    expect(await getAuditEvent(ctx.db, beta, id)).toBeNull()
    const future = new Date(Date.now() + 60_000)
    expect(await listAudit(ctx.db, alpha, future)).toEqual([])

    expect(await markAuditUndone(ctx.db, beta, id, aliceId)).toBe(false)
    expect(await markAuditUndone(ctx.db, alpha, never, aliceId)).toBe(false)
    expect(await markAuditUndone(ctx.db, alpha, id, aliceId)).toBe(true)
    expect(await markAuditUndone(ctx.db, alpha, id, aliceId)).toBe(false)
    expect((await getAuditEvent(ctx.db, alpha, id))!.undoneAt).not.toBeNull()
    expect((await getAuditEvent(ctx.db, alpha, never))!.undoneAt).toBeNull()
  })
})

describe("approval policy", () => {
  it("starts from careful defaults and keeps each workspace's rules apart", async () => {
    const fresh = await getApprovalPolicy(ctx.db, alpha)
    expect(fresh.rules.delete).toBe("block")
    expect(fresh.rules.merge).toBe("owner")
    expect(fresh.expiry).toBe("24h")
    expect(await setApprovalRule(ctx.db, alpha, aliceId, "send", "owner")).toBe(
      "ask"
    )
    expect(
      await setApprovalSetting(ctx.db, alpha, aliceId, "expiry", "7d")
    ).toBe("24h")
    const changed = await getApprovalPolicy(ctx.db, alpha)
    expect(changed.rules.send).toBe("owner")
    expect(changed.rules.post).toBe("ask")
    expect(changed.expiry).toBe("7d")
    const other = await getApprovalPolicy(ctx.db, beta)
    expect(other.rules.send).toBe("ask")
    expect(other.expiry).toBe("24h")
    await expect(
      setApprovalRule(ctx.db, alpha, aliceId, "send", "never" as never)
    ).rejects.toThrow()
    await expect(
      setApprovalSetting(ctx.db, alpha, aliceId, "expiry", "1y" as never)
    ).rejects.toThrow()
  })
})

describe("Eve's actions under the approval policy (T-15, T-16)", () => {
  const request = (callId: string, organizationId: string) => ({
    callId,
    organizationId,
    requestedBy: miaId,
    sessionId: "s1",
    toolName: "send_email",
    action: "send" as const,
    rule: "ask" as const,
    answeredBy: "requester" as const,
    prompt: "Send the email to the board?",
    expiresAt: new Date(Date.now() + 3_600_000),
  })

  it("keeps the first decision of a call, read only in its workspace", async () => {
    await recordApprovalRequest(ctx.db, request("call-1", alpha))
    // The policy runs again before an approved call starts: the rule it was asked under stays.
    await recordApprovalRequest(ctx.db, {
      ...request("call-1", alpha),
      rule: "owner",
    })
    const kept = await getApprovalRequest(ctx.db, alpha, "call-1")
    expect(kept?.rule).toBe("ask")
    expect(kept?.approvedBy).toBeNull()
    expect(await getApprovalRequest(ctx.db, beta, "call-1")).toBeNull()
    // Another workspace cannot take over a call id.
    await recordApprovalRequest(ctx.db, request("call-1", beta))
    expect(await getApprovalRequest(ctx.db, beta, "call-1")).toBeNull()
  })

  it("notes the approver once and puts the action in the trail as Eve for the person", async () => {
    await markApprovalApproved(ctx.db, beta, "call-1", aliceId)
    expect(
      (await getApprovalRequest(ctx.db, alpha, "call-1"))?.approvedBy
    ).toBeNull()
    await markApprovalApproved(ctx.db, alpha, "call-1", aliceId)
    await markApprovalApproved(ctx.db, alpha, "call-1", miaId)
    expect(
      (await getApprovalRequest(ctx.db, alpha, "call-1"))?.approvedBy
    ).toBe(aliceId)

    expect(await recordAgentAction(ctx.db, beta, "call-1")).toBeNull()
    expect(await recordAgentAction(ctx.db, alpha, "no-such-call")).toBeNull()
    const id = await recordAgentAction(ctx.db, alpha, "call-1")
    const event = await getAuditEvent(ctx.db, alpha, id!)
    expect(event).toMatchObject({
      actorId: miaId,
      actorName: "Mia Ross",
      byAgent: true,
      action: "agent.action",
      area: "agent",
      params: {
        action: "send",
        what: "Send the email to the board?",
        approvedBy: "Alice Park",
      },
      undo: null,
    })
    expect(await getAuditEvent(ctx.db, beta, id!)).toBeNull()
  })
})
