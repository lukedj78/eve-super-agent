import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The approval policy (T-15): what each workspace rule does to a call, who may answer it, and that every tool the agent
// carries declares which kind of action it is. The database is a stand-in; the real tables are tested in packages/auth.

const db = {
  getApprovalPolicy: vi.fn(),
  recordApprovalRequest: vi.fn(),
  getApprovalRequest: vi.fn(),
  markApprovalApproved: vi.fn(),
}
vi.mock("@eve-super-agent/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@eve-super-agent/db")>()),
  getDb: () => ({}),
  ...db,
}))

const { DEFAULT_APPROVAL_RULES, DEFAULT_APPROVAL_SETTINGS } =
  await import("@eve-super-agent/db")
const { agentApproval, askFor, decideAction, decideAnswer } =
  await import("../agent/lib/approval-policy")

type Rules = typeof DEFAULT_APPROVAL_RULES
const policy = (
  rules: Partial<Rules> = {},
  settings: Partial<typeof DEFAULT_APPROVAL_SETTINGS> = {}
) => ({
  ...DEFAULT_APPROVAL_SETTINGS,
  ...settings,
  rules: { ...DEFAULT_APPROVAL_RULES, ...rules },
})

const person = (userId: string, tenantId = "alpha", role = "member") => ({
  authenticator: "app",
  issuer: "eve-super-agent",
  principalType: "user",
  principalId: userId,
  attributes: { tenantId, role },
})

const callCtx = (
  options: {
    current?: ReturnType<typeof person> | null
    initiator?: ReturnType<typeof person> | null
    toolName?: string
    input?: Record<string, unknown>
    annotations?: Record<string, unknown>
  } = {}
) => {
  const current =
    options.current === undefined ? person("mia") : options.current
  return {
    abortSignal: new AbortController().signal,
    callId: "call-1",
    toolName: options.toolName ?? "send_email",
    toolInput: options.input ?? { to: "board@example.com" },
    toolAnnotations: options.annotations,
    session: {
      id: "s1",
      auth: {
        current,
        initiator:
          options.initiator === undefined ? current : options.initiator,
      },
    },
  } as never
}

const answerCtx = (
  responder: ReturnType<typeof person>,
  decision: "approve" | "deny" = "approve",
  requester: ReturnType<typeof person> | null = person("mia")
) =>
  ({
    request: {
      callId: "call-1",
      interactionId: "i1",
      principal: requester,
      toolName: "send_email",
    },
    response: { decision, principal: responder },
    session: { id: "s1", initiator: requester, turn: { id: "t1" } },
    auth: {},
  }) as never

const kept = (
  rule: string,
  answeredBy = "requester",
  expiresAt = new Date(Date.now() + 60_000)
) => ({
  callId: "call-1",
  organizationId: "alpha",
  requestedBy: "mia",
  sessionId: "s1",
  toolName: "send_email",
  action: "send",
  rule,
  answeredBy,
  prompt: "",
  expiresAt,
  approvedBy: null,
  createdAt: new Date(),
})

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test")
  db.getApprovalPolicy.mockResolvedValue(policy())
  db.recordApprovalRequest.mockResolvedValue(undefined)
  db.getApprovalRequest.mockResolvedValue(null)
  db.markApprovalApproved.mockResolvedValue(undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("a call under the workspace's rules", () => {
  it("asks by default before sending, and keeps the rule with the call", async () => {
    expect(await decideAction("send", callCtx(), "Send it?")).toBe(
      "user-approval"
    )
    expect(db.getApprovalPolicy).toHaveBeenCalledWith({}, "alpha")
    expect(db.recordApprovalRequest).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        callId: "call-1",
        organizationId: "alpha",
        requestedBy: "mia",
        action: "send",
        rule: "ask",
        answeredBy: "requester",
        prompt: "Send it?",
      })
    )
    const { expiresAt } = db.recordApprovalRequest.mock.calls[0]![1]
    expect(expiresAt.getTime() - Date.now()).toBeGreaterThan(23 * 3_600_000)
  })

  it("runs on its own, waits for an owner, or never runs, as the rule says", async () => {
    db.getApprovalPolicy.mockResolvedValue(
      policy({ send: "auto", spend: "owner" })
    )
    expect(await decideAction("send", callCtx())).toMatchObject({
      type: "approved",
    })
    expect(await decideAction("spend", callCtx())).toBe("user-approval")
    expect(await decideAction("delete", callCtx())).toMatchObject({
      type: "denied",
      reason: expect.stringContaining("deleting"),
    })
    expect(await decideAction("read", callCtx())).toBe("not-applicable")
    // Reading and blocked calls leave no record; the others do.
    expect(
      db.recordApprovalRequest.mock.calls.map(([, row]) => row.rule)
    ).toEqual(["auto", "owner"])
  })

  it("fails closed when the policy or the record cannot be written", async () => {
    db.getApprovalPolicy.mockRejectedValueOnce(new Error("down"))
    expect(await decideAction("read", callCtx())).toMatchObject({
      type: "denied",
    })
    db.recordApprovalRequest.mockRejectedValueOnce(new Error("down"))
    expect(await decideAction("send", callCtx())).toMatchObject({
      type: "denied",
    })
  })

  it("refuses a turn that crosses workspaces, whatever the rule", async () => {
    db.getApprovalPolicy.mockResolvedValue(policy({ send: "auto" }))
    expect(
      await decideAction("send", callCtx({ initiator: person("bob", "beta") }))
    ).toMatchObject({ type: "denied" })
    expect(
      await decideAction("send", callCtx({ input: { tenantId: "beta" } }))
    ).toMatchObject({ type: "denied" })
    expect(db.getApprovalPolicy).not.toHaveBeenCalled()
  })

  it("uses the product's defaults with no workspace or no database, and keeps nothing", async () => {
    expect(await decideAction("merge", callCtx({ current: null }))).toBe(
      "user-approval"
    )
    vi.stubEnv("DATABASE_URL", "")
    expect(await decideAction("delete", callCtx())).toMatchObject({
      type: "denied",
    })
    expect(db.getApprovalPolicy).not.toHaveBeenCalled()
    expect(db.recordApprovalRequest).not.toHaveBeenCalled()
  })
})

describe("who may answer", () => {
  it("lets the person who asked approve, and refuses anyone outside the workspace", async () => {
    db.getApprovalRequest.mockResolvedValue(kept("ask"))
    expect(await decideAnswer("send", answerCtx(person("mia")))).toEqual({
      status: "allowed",
    })
    expect(db.markApprovalApproved).toHaveBeenCalledWith(
      {},
      "alpha",
      "call-1",
      "mia"
    )
    expect(
      await decideAnswer("send", answerCtx(person("zed", "beta", "owner")))
    ).toMatchObject({ status: "rejected" })
    expect(
      await decideAnswer("send", answerCtx(person("ann"), "approve", null))
    ).toMatchObject({ status: "rejected" })
  })

  it("answers by the rule the request was made under, not today's", async () => {
    db.getApprovalRequest.mockResolvedValue(kept("owner"))
    db.getApprovalPolicy.mockResolvedValue(policy({ send: "ask" }))
    expect(await decideAnswer("send", answerCtx(person("mia")))).toMatchObject({
      status: "rejected",
      reason: expect.stringContaining("owner"),
    })
    expect(
      await decideAnswer("send", answerCtx(person("alice", "alpha", "owner")))
    ).toEqual({ status: "allowed" })
    // The person who asked can still withdraw it.
    expect(
      await decideAnswer("send", answerCtx(person("mia"), "deny"))
    ).toEqual({ status: "allowed" })
    expect(db.getApprovalPolicy).not.toHaveBeenCalled()
  })

  it("follows who can answer: the person who asked, owners only, or any member; owners always", async () => {
    db.getApprovalRequest.mockResolvedValue(kept("ask", "requester"))
    expect(await decideAnswer("send", answerCtx(person("ann")))).toMatchObject({
      status: "rejected",
    })
    expect(
      await decideAnswer("send", answerCtx(person("ann"), "deny"))
    ).toMatchObject({ status: "rejected" })
    db.getApprovalRequest.mockResolvedValue(kept("ask", "anyone"))
    expect(await decideAnswer("send", answerCtx(person("ann")))).toEqual({
      status: "allowed",
    })
    db.getApprovalRequest.mockResolvedValue(kept("ask", "owner"))
    expect(await decideAnswer("send", answerCtx(person("mia")))).toMatchObject({
      status: "rejected",
    })
    expect(
      await decideAnswer("send", answerCtx(person("alice", "alpha", "owner")))
    ).toEqual({ status: "allowed" })
  })

  it("refuses an approval after the request expired, but still lets it be denied", async () => {
    db.getApprovalRequest.mockResolvedValue(
      kept("ask", "requester", new Date(Date.now() - 1000))
    )
    expect(await decideAnswer("send", answerCtx(person("mia")))).toMatchObject({
      status: "rejected",
      reason: expect.stringContaining("expired"),
    })
    expect(
      await decideAnswer("send", answerCtx(person("mia"), "deny"))
    ).toEqual({ status: "allowed" })
    expect(db.markApprovalApproved).not.toHaveBeenCalled()
  })

  it("lets no one whose access is ask approve, their own request included, but lets them withdraw it (H8)", async () => {
    db.getApprovalRequest.mockResolvedValue(kept("ask", "anyone"))
    const asker = {
      ...person("mia"),
      attributes: { tenantId: "alpha", role: "member", access: "ask" },
    }
    expect(await decideAnswer("send", answerCtx(asker))).toMatchObject({
      status: "rejected",
      reason: expect.stringContaining("ask, not approve"),
    })
    expect(await decideAnswer("send", answerCtx(asker, "deny"))).toEqual({
      status: "allowed",
    })
  })

  it("falls back to the current policy for a request with no record", async () => {
    db.getApprovalPolicy.mockResolvedValue(policy({}, { answeredBy: "anyone" }))
    expect(await decideAnswer("send", answerCtx(person("ann")))).toEqual({
      status: "allowed",
    })
    expect(db.markApprovalApproved).not.toHaveBeenCalled()
  })
})

describe("askFor", () => {
  it("shows the tool's sentence, written from the input, and keeps it with the call", async () => {
    const approval = askFor<{ to: string }>(
      "send",
      ({ input }) => `Send the email to ${input.to}?`
    )
    expect(
      approval.prompt!({
        callId: "c",
        toolName: "send_email",
        input: { to: "ann@example.com" },
      })
    ).toBe("Send the email to ann@example.com?")
    expect(await approval.request(callCtx())).toBe("user-approval")
    expect(db.recordApprovalRequest.mock.calls[0]![1].prompt).toBe(
      "Send the email to board@example.com?"
    )
    expect(
      askFor("merge").prompt!({ callId: "c", toolName: "x", input: {} })
    ).toBe("Merge this pull request?")
  })
})

describe("the agent-wide policy", () => {
  it("leaves the agent's own tools to their askFor", async () => {
    expect(await agentApproval(callCtx({ toolName: "send_email" }))).toBe(
      undefined
    )
    expect(await agentApproval(callCtx({ toolName: "memory__remember" }))).toBe(
      undefined
    )
  })

  it("gives a connection's tools the rule for reading, deleting or a new tool", async () => {
    expect(
      await agentApproval(
        callCtx({
          toolName: "linear__list",
          annotations: { readOnlyHint: true },
        })
      )
    ).toBe("not-applicable")
    expect(
      await agentApproval(
        callCtx({
          toolName: "linear__delete_issue",
          annotations: { destructiveHint: true },
        })
      )
    ).toMatchObject({ type: "denied" })
    expect(
      await agentApproval(callCtx({ toolName: "linear__create_issue" }))
    ).toBe("user-approval")
    db.getApprovalPolicy.mockResolvedValue(policy({}, { newTools: "block" }))
    expect(
      await agentApproval(callCtx({ toolName: "linear__create_issue" }))
    ).toMatchObject({ type: "denied" })
    db.getApprovalPolicy.mockResolvedValue(policy({}, { newTools: "auto" }))
    expect(
      await agentApproval(callCtx({ toolName: "linear__create_issue" }))
    ).toBe("not-applicable")
  })

  it("refuses any call in a turn that crosses workspaces", async () => {
    expect(
      await agentApproval(
        callCtx({ toolName: "send_email", initiator: person("bob", "beta") })
      )
    ).toMatchObject({ type: "denied" })
  })
})

describe("every tool says which kind of action it is", () => {
  // Files that are not one tool under askFor, each with why: eve never gates `no_reply` (it ends a turn quietly);
  // capabilities.ts mounts the modules' tools, each under askFor by lib/capabilities.ts (tested in capabilities.test.ts);
  // the proposal tools ask the person themselves, whatever the policy says, and change nothing until a reviewer
  // decides on the Knowledge or Skills page. `hand_to_specialist` (I9, only in a customer's chat) is itself the
  // hand-over to a person, and nobody in that chat could answer a request for approval.
  const UNGATED = new Set([
    "no_reply.ts",
    "capabilities.ts",
    "propose_wiki_page.ts",
    "propose_skill_update.ts",
    "suggest_wiki_links.ts",
    "hand_to_specialist.ts",
    // `ask_question` waits for the person's answer: nothing happens until they give it.
    "ask_question.ts",
  ])
  const dir = join(import.meta.dirname, "../agent/tools")
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"))

  it.each(files)("%s declares its approval through askFor", (file) => {
    if (UNGATED.has(file)) return
    const source = readFileSync(join(dir, file), "utf8")
    expect(source).toMatch(
      /approval:\s*askFor\(\s*"(send|post|pr|merge|spend|browser|delete|read)"/
    )
  })
})
