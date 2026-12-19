import {
  APPROVAL_EXPIRY_MS,
  type ApprovalActionId,
  type ApprovalPolicy as WorkspacePolicy,
  type ApprovalRuleId,
  DEFAULT_APPROVAL_RULES,
  DEFAULT_APPROVAL_SETTINGS,
} from "@eve-super-agent/db"
import type { SessionAuthContext } from "eve/context"
import type {
  ApprovalConfiguration,
  ApprovalContext,
  ApprovalPolicy,
  ApprovalPrompt,
  ApprovalResponseContext,
  ApprovalResponseDecision,
  ApprovalStatus,
} from "eve/tools/approval"

import { mayApprove as accessLetsApprove } from "./access"
import { tenantCaller } from "./tenant"

// The approval policy (US-3, T-15): before one of Eve's actions runs, the workspace's rules (H4) decide whether it runs
// on its own, waits for a person, waits for an owner, or never runs from a chat. Every tool that does something says
// which kind of action it is with `askFor`; a connection's tools fall under the rule for a new tool, or the rule for
// reading or deleting when the server says that is what they do. The rules are read when the call is made and kept
// with it, so a request already waiting keeps the rule it was made under, and its answer is checked against them.

export type { ApprovalActionId }

/** The sentence shown when the tool did not write its own: what Eve is about to do, as a question. */
export const ACTION_PROMPTS: Record<ApprovalActionId, string> = {
  send: "Send this message?",
  post: "Post this in the team channel?",
  pr: "Open this pull request?",
  merge: "Merge this pull request?",
  spend: "Spend this money?",
  browser: "Let Eve use the browser for this?",
  delete: "Delete this?",
  read: "Let Eve read this?",
}

/** Why a blocked action did not run, for the model to tell the person. */
const BLOCKED: Record<ApprovalActionId, string> = {
  send: "sending emails or messages",
  post: "posting in team channels",
  pr: "opening pull requests",
  merge: "merging pull requests",
  spend: "spending money",
  browser: "filling forms in the browser",
  delete: "deleting",
  read: "reading this",
}

/** Connection tools are named `<connection>__<tool>`; these prefixes are the agent's own, with approvals of their own. */
const OWN_PREFIXES = new Set(["eve", "memory"])

const hasDatabase = () => Boolean(process.env.DATABASE_URL)

const tenantOf = (auth: SessionAuthContext | null | undefined) => {
  const tenantId = auth?.attributes.tenantId
  return typeof tenantId === "string" && tenantId ? tenantId : null
}

/** The workspace's rules, or the product's defaults for a caller with no workspace or an app with no database. */
async function policyOf(tenantId: string | null): Promise<WorkspacePolicy> {
  if (!tenantId || !hasDatabase())
    return {
      ...DEFAULT_APPROVAL_SETTINGS,
      rules: { ...DEFAULT_APPROVAL_RULES },
    }
  const { getApprovalPolicy, getDb } = await import("@eve-super-agent/db")
  return getApprovalPolicy(getDb(), tenantId)
}

/**
 * The turn must belong to one workspace: the person acting now and the one who started the session are in the same
 * workspace, and no input names another one. Returns the refusal, or null when the call may go on.
 */
function crossTenant(ctx: ApprovalContext): ApprovalStatus | null {
  const current = tenantOf(ctx.session.auth.current)
  const initiator = tenantOf(ctx.session.auth.initiator)
  if (current && initiator && current !== initiator)
    return {
      type: "denied",
      reason: "This conversation belongs to another workspace.",
    }
  const input = ctx.toolInput as Record<string, unknown> | undefined
  for (const key of ["tenantId", "organizationId", "workspaceId"]) {
    const value = input?.[key]
    if (current && typeof value === "string" && value !== current)
      return {
        type: "denied",
        reason: "A tool cannot act on another workspace.",
      }
  }
  return null
}

/** What a rule means for one call, before anyone is asked. */
export function statusOf(
  action: ApprovalActionId,
  rule: ApprovalRuleId | "ask" | "auto" | "block"
): ApprovalStatus {
  switch (rule) {
    case "auto":
      return action === "read"
        ? "not-applicable"
        : {
            type: "approved",
            reason: "The workspace lets Eve do this on its own.",
          }
    case "block":
      return {
        type: "denied",
        reason: `This workspace's approval policy never lets Eve do this from a chat (${BLOCKED[action]}). Tell the person, and say an owner or admin can change it under Approval policy.`,
      }
    default:
      return "user-approval"
  }
}

/**
 * Decides one call of a kind of action from the workspace's rules. A rule that asks is kept with the call (who may
 * answer, until when) so the answer is checked against the rule the person saw. A policy that cannot be read refuses:
 * it never lets a call through on a guess.
 */
export async function decideAction(
  action: ApprovalActionId,
  ctx: ApprovalContext,
  prompt = ""
): Promise<ApprovalStatus> {
  const refused = crossTenant(ctx)
  if (refused) return refused
  const caller = tenantCaller(ctx)
  let policy: WorkspacePolicy
  try {
    policy = await policyOf(caller?.tenantId ?? null)
  } catch (error) {
    console.error(
      "[approval] could not read the policy:",
      error instanceof Error ? error.message : error
    )
    return {
      type: "denied",
      reason:
        "The workspace's approval policy could not be read, so nothing runs. Try again in a moment.",
    }
  }
  const rule = policy.rules[action]
  const status = statusOf(action, rule)
  if (caller && hasDatabase() && action !== "read" && rule !== "block") {
    const { getDb, recordApprovalRequest } = await import("@eve-super-agent/db")
    try {
      await recordApprovalRequest(getDb(), {
        callId: ctx.callId,
        organizationId: caller.tenantId,
        requestedBy: caller.userId,
        sessionId: ctx.session.id,
        toolName: ctx.toolName,
        action,
        rule,
        answeredBy: policy.answeredBy,
        prompt,
        expiresAt: new Date(Date.now() + APPROVAL_EXPIRY_MS[policy.expiry]),
      })
    } catch (error) {
      // Without the record the answer cannot be checked against the rule: refuse rather than ask on a weaker check.
      console.error(
        "[approval] could not keep the request:",
        error instanceof Error ? error.message : error
      )
      return {
        type: "denied",
        reason:
          "The request could not be recorded, so nothing runs. Try again in a moment.",
      }
    }
  }
  return status
}

/**
 * Who may answer a request: someone signed in to the same workspace, and then by the rule it was made under. Owners
 * can always answer; an action for owners only waits for one; otherwise the workspace's "who can answer" setting
 * decides (the person who asked, owners only, or any member). Anyone who could approve may also deny, and the person
 * who asked can always withdraw. An approval that comes after the request expired is refused.
 */
export async function decideAnswer(
  action: ApprovalActionId,
  ctx: ApprovalResponseContext,
  now: Date = new Date()
): Promise<ApprovalResponseDecision> {
  const requester = ctx.request.principal
  const responder = ctx.response.principal
  const tenantId = tenantOf(requester)
  if (
    !requester ||
    !tenantId ||
    responder.principalType !== "user" ||
    tenantOf(responder) !== tenantId
  )
    return {
      status: "rejected",
      reason: "Only someone in this workspace can answer this request.",
    }
  const isRequester = responder.principalId === requester.principalId
  // H8: someone whose access to Eve is "ask" uses Eve but approves nothing, their own requests included. They can still
  // withdraw what they asked for.
  if (
    ctx.response.decision !== "deny" &&
    !accessLetsApprove(responder.attributes)
  )
    return {
      status: "rejected",
      reason:
        "Your access to Eve in this workspace lets you ask, not approve. Someone who may approve has to answer.",
    }
  const isOwner = responder.attributes.role === "owner"
  let record: Awaited<
    ReturnType<typeof import("@eve-super-agent/db").getApprovalRequest>
  > = null
  let policy: WorkspacePolicy | null = null
  try {
    if (hasDatabase()) {
      const { getApprovalRequest, getDb } = await import("@eve-super-agent/db")
      record = await getApprovalRequest(getDb(), tenantId, ctx.request.callId)
    }
    if (!record) policy = await policyOf(tenantId)
  } catch (error) {
    console.error(
      "[approval] could not read the request:",
      error instanceof Error ? error.message : error
    )
    return {
      status: "rejected",
      reason: "The request could not be checked. Try again in a moment.",
    }
  }
  const rule = record?.rule ?? policy!.rules[action]
  const answeredBy = record?.answeredBy ?? policy!.answeredBy

  const mayApprove =
    isOwner ||
    (rule !== "owner" &&
      (answeredBy === "anyone" || (answeredBy === "requester" && isRequester)))

  if (ctx.response.decision === "deny")
    return mayApprove || isRequester
      ? { status: "allowed" }
      : { status: "rejected", reason: "You cannot answer this request." }

  if (record && record.expiresAt.getTime() <= now.getTime())
    return {
      status: "rejected",
      reason: "This request expired. Ask Eve again if it still needs doing.",
    }
  if (!mayApprove)
    return {
      status: "rejected",
      reason:
        rule === "owner"
          ? "Only an owner of the workspace can approve this."
          : answeredBy === "owner"
            ? "Only an owner of the workspace can answer Eve's requests."
            : "Only the person who asked can approve this.",
    }
  if (record && hasDatabase()) {
    const { getDb, markApprovalApproved } = await import("@eve-super-agent/db")
    await markApprovalApproved(
      getDb(),
      tenantId,
      ctx.request.callId,
      responder.principalId
    ).catch((error: unknown) =>
      console.error("[approval] could not note the approver", error)
    )
  }
  return { status: "allowed" }
}

/**
 * The approval of a tool that acts: the kind of action it is (one of the rows of the Approval policy page) and the
 * sentence the person reads, written from the call's input. Without a sentence, the action's own question is shown.
 *
 * ```ts
 * approval: askFor("send", ({ input }) => `Send the email to ${input.to}?`)
 * ```
 */
export function askFor<TInput = Record<string, unknown>>(
  action: ApprovalActionId,
  prompt?: ApprovalPrompt<TInput>,
  options?: {
    /**
     * A call that is only a read after all (a query cheap enough on tables Eve may read freely, E7): it falls under the
     * rule for reading instead. Any error keeps the action's own rule.
     */
    readsOnly?: (input: TInput) => Promise<boolean>
  }
): ApprovalConfiguration<TInput> {
  const sentence: ApprovalPrompt<TInput> =
    prompt ?? (() => ACTION_PROMPTS[action])
  return {
    request: async (ctx) => {
      if (options?.readsOnly && ctx.toolInput !== undefined) {
        const reads = await options
          .readsOnly(ctx.toolInput as TInput)
          .catch(() => false)
        if (reads)
          return decideAction("read", ctx as ApprovalContext, ACTION_PROMPTS.read)
      }
      let shown = ACTION_PROMPTS[action]
      try {
        if (ctx.toolInput !== undefined)
          shown = sentence({
            callId: ctx.callId,
            input: ctx.toolInput as TInput,
            toolName: ctx.toolName,
          })
      } catch {
        // A sentence that cannot be written from this input falls back to the action's own question.
      }
      return decideAction(action, ctx as ApprovalContext, shown)
    },
    prompt: sentence,
    response: (ctx) => decideAnswer(action, ctx as ApprovalResponseContext),
  }
}

/** Which rule a connection's tool falls under: what the server says it does, else the rule for a new tool. */
export function connectionAction(
  annotations: ApprovalContext["toolAnnotations"]
): ApprovalActionId | "new" {
  if (annotations?.readOnlyHint === true) return "read"
  if (annotations?.destructiveHint === true) return "delete"
  return "new"
}

/**
 * The agent-wide policy (`agent.ts`): every call goes through it, and eve keeps the stricter of it and the tool's own.
 * The agent's own tools decide for themselves with `askFor`; a connection's tools, which declare no approval of their
 * own, get the workspace's rule here.
 */
export const agentApproval: ApprovalPolicy = async (ctx) => {
  const refused = crossTenant(ctx)
  if (refused) return refused
  const separator = ctx.toolName.indexOf("__")
  if (separator <= 0 || OWN_PREFIXES.has(ctx.toolName.slice(0, separator)))
    return undefined
  const action = connectionAction(ctx.toolAnnotations)
  if (action !== "new") return decideAction(action, ctx, ACTION_PROMPTS[action])
  let policy: WorkspacePolicy
  try {
    policy = await policyOf(tenantCaller(ctx)?.tenantId ?? null)
  } catch {
    return {
      type: "denied",
      reason:
        "The workspace's approval policy could not be read, so nothing runs. Try again in a moment.",
    }
  }
  return policy.newTools === "auto"
    ? "not-applicable"
    : policy.newTools === "block"
      ? {
          type: "denied",
          reason:
            "This workspace blocks tools that have no rule yet. Tell the person; an owner or admin can change it under Approval policy.",
        }
      : "user-approval"
}
