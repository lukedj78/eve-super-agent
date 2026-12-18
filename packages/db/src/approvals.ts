import { eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { approvalPolicy } from "./schema/approvals.ts"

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
