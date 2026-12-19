import { and, eq, inArray, isNull } from "drizzle-orm"

import { recordAudit } from "./audit.ts"

import type { Db } from "./client.ts"
import { approvalPolicy, approvalRequest } from "./schema/approvals.ts"
import { user } from "./schema/auth.ts"

// The approval policy (H4). The defaults are careful: anything that leaves the workspace, changes code or data, or
// spends money waits for a person; merging and spending wait for an owner; deleting never runs from a chat; reading
// what Eve can already see runs on its own. Owners and admins change them; everyone in the workspace reads them.

export const APPROVAL_ACTIONS = [
  "send",
  "post",
  "pr",
  "merge",
  "spend",
  "browser",
  "delete",
  "read",
] as const
export type ApprovalActionId = (typeof APPROVAL_ACTIONS)[number]

export const APPROVAL_RULES = ["ask", "auto", "owner", "block"] as const
export type ApprovalRuleId = (typeof APPROVAL_RULES)[number]

export const APPROVAL_NEW_TOOLS = ["ask", "auto", "block"] as const
export const APPROVAL_EXPIRIES = ["1h", "24h", "7d"] as const
export const APPROVAL_ANSWERED_BY = ["requester", "owner", "anyone"] as const

export type ApprovalSettings = {
  newTools: (typeof APPROVAL_NEW_TOOLS)[number]
  expiry: (typeof APPROVAL_EXPIRIES)[number]
  answeredBy: (typeof APPROVAL_ANSWERED_BY)[number]
}
export type ApprovalSetting = keyof ApprovalSettings

export const DEFAULT_APPROVAL_SETTINGS: ApprovalSettings = {
  newTools: "ask",
  expiry: "24h",
  answeredBy: "requester",
}

export const DEFAULT_APPROVAL_RULES: Record<ApprovalActionId, ApprovalRuleId> =
  {
    send: "ask",
    post: "ask",
    pr: "ask",
    merge: "owner",
    spend: "owner",
    browser: "ask",
    delete: "block",
    read: "auto",
  }

const CHOICES: { [K in ApprovalSetting]: readonly string[] } = {
  newTools: APPROVAL_NEW_TOOLS,
  expiry: APPROVAL_EXPIRIES,
  answeredBy: APPROVAL_ANSWERED_BY,
}

const isOneOf = <T extends string>(
  list: readonly T[],
  value: unknown
): value is T =>
  typeof value === "string" && (list as readonly string[]).includes(value)

export const isApprovalAction = (value: unknown): value is ApprovalActionId =>
  isOneOf(APPROVAL_ACTIONS, value)
export const isApprovalRule = (value: unknown): value is ApprovalRuleId =>
  isOneOf(APPROVAL_RULES, value)
export const isApprovalSetting = (value: unknown): value is ApprovalSetting =>
  typeof value === "string" && value in CHOICES
export const isApprovalChoice = (setting: ApprovalSetting, value: unknown) =>
  isOneOf(CHOICES[setting], value)

export type ApprovalPolicy = ApprovalSettings & {
  rules: Record<ApprovalActionId, ApprovalRuleId>
}

/** The workspace's policy, with the product defaults wherever it chose nothing (or something no longer offered). */
export async function getApprovalPolicy(
  db: Db,
  organizationId: string
): Promise<ApprovalPolicy> {
  const [row] = await db
    .select()
    .from(approvalPolicy)
    .where(eq(approvalPolicy.organizationId, organizationId))
    .limit(1)
  const pick = <K extends ApprovalSetting>(key: K, value: unknown) =>
    (isApprovalChoice(key, value)
      ? value
      : DEFAULT_APPROVAL_SETTINGS[key]) as ApprovalSettings[K]
  const rules = { ...DEFAULT_APPROVAL_RULES }
  for (const action of APPROVAL_ACTIONS) {
    const rule = row?.rules[action]
    if (isApprovalRule(rule)) rules[action] = rule
  }
  return {
    newTools: pick("newTools", row?.newTools),
    expiry: pick("expiry", row?.expiry),
    answeredBy: pick("answeredBy", row?.answeredBy),
    rules,
  }
}

/** Sets one action's rule and answers the rule it had before. The caller has checked the person's role. */
export async function setApprovalRule(
  db: Db,
  organizationId: string,
  updatedBy: string,
  action: ApprovalActionId,
  rule: ApprovalRuleId
): Promise<ApprovalRuleId> {
  if (!isApprovalAction(action))
    throw new Error(`Unknown action: ${String(action)}`)
  if (!isApprovalRule(rule)) throw new Error(`Unknown rule: ${String(rule)}`)
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ rules: approvalPolicy.rules })
      .from(approvalPolicy)
      .where(eq(approvalPolicy.organizationId, organizationId))
      .for("update")
      .limit(1)
    const before = isApprovalRule(row?.rules[action])
      ? (row!.rules[action] as ApprovalRuleId)
      : DEFAULT_APPROVAL_RULES[action]
    const rules = { ...(row?.rules ?? {}), [action]: rule }
    await tx
      .insert(approvalPolicy)
      .values({ organizationId, rules, updatedBy })
      .onConflictDoUpdate({
        target: approvalPolicy.organizationId,
        set: { rules, updatedBy },
      })
    return before
  })
}

/** Sets one of the defaults and answers the value it had before. The caller has checked the person's role. */
export async function setApprovalSetting<K extends ApprovalSetting>(
  db: Db,
  organizationId: string,
  updatedBy: string,
  setting: K,
  value: ApprovalSettings[K]
): Promise<ApprovalSettings[K]> {
  if (!isApprovalSetting(setting))
    throw new Error(`Unknown setting: ${String(setting)}`)
  if (!isApprovalChoice(setting, value))
    throw new Error(`Unknown value: ${String(value)}`)
  const before = (await getApprovalPolicy(db, organizationId))[setting]
  const column = { [setting]: value } as Partial<ApprovalSettings>
  await db
    .insert(approvalPolicy)
    .values({ organizationId, ...column, updatedBy })
    .onConflictDoUpdate({
      target: approvalPolicy.organizationId,
      set: { ...column, updatedBy },
    })
  return before
}

/** How long a request waits for an answer, by the workspace's `expiry` setting. */
export const APPROVAL_EXPIRY_MS: Record<ApprovalSettings["expiry"], number> = {
  "1h": 3_600_000,
  "24h": 86_400_000,
  "7d": 7 * 86_400_000,
}

export type ApprovalRequestRecord = {
  callId: string
  organizationId: string
  requestedBy: string
  sessionId: string
  toolName: string
  action: ApprovalActionId
  rule: ApprovalRuleId
  answeredBy: ApprovalSettings["answeredBy"]
  prompt: string
  expiresAt: Date
  approvedBy: string | null
  createdAt: Date
}

/**
 * Keeps how the policy decided one of Eve's calls. The policy runs again when an approved call is about to start, so the
 * first record stands: a request keeps the rule it was made under.
 */
export async function recordApprovalRequest(
  db: Db,
  input: Omit<ApprovalRequestRecord, "approvedBy" | "createdAt">
): Promise<void> {
  if (!isApprovalAction(input.action) || !isApprovalRule(input.rule))
    throw new Error("Unknown action or rule")
  await db
    .insert(approvalRequest)
    .values({
      ...input,
      toolName: input.toolName.slice(0, 200),
      prompt: input.prompt.slice(0, 300),
    })
    .onConflictDoNothing()
}

/** How the policy decided a call, inside the workspace it was made in; null when it never asked or ran on its own. */
export async function getApprovalRequest(
  db: Db,
  organizationId: string,
  callId: string
): Promise<ApprovalRequestRecord | null> {
  const [row] = await db
    .select()
    .from(approvalRequest)
    .where(
      and(
        eq(approvalRequest.callId, callId),
        eq(approvalRequest.organizationId, organizationId)
      )
    )
    .limit(1)
  if (!row || !isApprovalAction(row.action) || !isApprovalRule(row.rule))
    return null
  return {
    ...row,
    action: row.action,
    rule: row.rule,
    answeredBy: isApprovalChoice("answeredBy", row.answeredBy)
      ? (row.answeredBy as ApprovalSettings["answeredBy"])
      : DEFAULT_APPROVAL_SETTINGS.answeredBy,
  }
}

/** Notes who approved a call, once: the first approval that was let through. */
export async function markApprovalApproved(
  db: Db,
  organizationId: string,
  callId: string,
  approvedBy: string
): Promise<void> {
  await db
    .update(approvalRequest)
    .set({ approvedBy })
    .where(
      and(
        eq(approvalRequest.callId, callId),
        eq(approvalRequest.organizationId, organizationId),
        isNull(approvalRequest.approvedBy)
      )
    )
}

/**
 * The name of whoever approved a call, for the card that says who did (E11). A call the workspace lets run on its own
 * has no approver: then the name of the person it ran for.
 */
export async function approverName(
  db: Db,
  organizationId: string,
  callId: string,
  forUserId: string
): Promise<string> {
  const [approved] = await db
    .select({ name: user.name })
    .from(approvalRequest)
    .innerJoin(user, eq(user.id, approvalRequest.approvedBy))
    .where(
      and(
        eq(approvalRequest.callId, callId),
        eq(approvalRequest.organizationId, organizationId)
      )
    )
    .limit(1)
  if (approved) return approved.name
  const [self] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, forUserId))
    .limit(1)
  return self?.name ?? ""
}

/**
 * One of Eve's actions that ran, in the workspace's audit trail (T-16): Eve did it on behalf of the person who asked,
 * with the kind of action, what it was, and who approved it when someone did. Only actions the policy kept a record of
 * get here, so reading never fills the trail. Answers the event's id, or null when the call has no record.
 */
export async function recordAgentAction(
  db: Db,
  organizationId: string,
  callId: string,
  label?: string
): Promise<string | null> {
  const request = await getApprovalRequest(db, organizationId, callId)
  if (!request) return null
  const ids = [request.requestedBy, request.approvedBy].filter(
    (id): id is string => Boolean(id)
  )
  const names = new Map(
    (
      await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(inArray(user.id, ids))
    ).map((row) => [row.id, row.name])
  )
  return recordAudit(db, organizationId, {
    actorId: request.requestedBy,
    actorName: names.get(request.requestedBy) ?? "",
    byAgent: true,
    action: "agent.action",
    area: "agent",
    params: {
      action: request.action,
      what: (label?.trim() || request.prompt || request.toolName).slice(0, 200),
      ...(request.approvedBy
        ? { approvedBy: names.get(request.approvedBy) ?? "" }
        : {}),
    },
  })
}
