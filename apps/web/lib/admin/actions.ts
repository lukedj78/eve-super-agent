"use server"

import {
  getAuditEvent,
  isModelJob,
  isModelProvider,
  ProviderKeyInputError,
  removeProviderKey,
  saveProviderKey,
  setModelRoute,
  isApprovalAction,
  isApprovalChoice,
  isApprovalRule,
  isApprovalSetting,
  setApprovalRule,
  setApprovalSetting,
  getDb,
  isOptionalModule,
  isTenantModel,
  markAuditUndone,
  saveTenantSettings,
  schema,
  setModule,
  countWorkspaceBrowserIdentities,
  deleteWorkspaceBrowserIdentities,
} from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"

import { recordChange } from "@/lib/admin/audit"
import { checkProviderKey } from "@/lib/admin/providers"
import { serverSecret } from "@/lib/server-secret"
import { getAuth } from "@/lib/auth"
import { getSessionTenant, getSessionWorkspace } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The admin pages' writes: members (H1), modules (H2) and undo in the audit trail (H5). Owners and admins only, in the
// workspace the session is active in; Better Auth's organization plugin checks the members' permissions again (an admin
// cannot touch an owner). Each change that goes through is recorded in the trail, with how to put it back where that
// is possible. The answer names a message key (Admin.errors), never a technical message.

const fail = (error: string): ActionResult => ({ ok: false, error })
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function manager() {
  const tenant = await getSessionTenant()
  if (!tenant) return null
  if (tenant.role !== "owner" && tenant.role !== "admin") return null
  return tenant
}

/** Better Auth's error code, as the page's message key. */
function errorOf(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "body" in error
      ? (error as { body?: { code?: string } }).body?.code
      : undefined
  switch (code) {
    case "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION":
      return "alreadyMember"
    case "USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION":
      return "alreadyInvited"
    case "YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER":
    case "YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER":
      return "lastOwner"
    case "YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER":
    case "YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER":
    case "YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION":
    case "YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION":
      return "notAllowed"
  }
  return "generic"
}

const done = (): ActionResult => {
  revalidatePath("/admin/members", "page")
  return { ok: true }
}

/** Invites an address as a member or an admin. Only an owner can make another owner, so that is not offered here. */
export async function inviteMember(input: {
  email: string
  role: string
}): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  const email = input.email.trim().toLowerCase()
  if (!EMAIL.test(email)) return fail("invalidEmail")
  if (input.role !== "member" && input.role !== "admin") return fail("generic")
  try {
    await getAuth().api.createInvitation({
      headers: await headers(),
      body: {
        email,
        role: input.role,
        organizationId: tenant.organizationId,
      },
    })
  } catch (error) {
    return fail(errorOf(error))
  }
  await recordChange(tenant, {
    action: "member.invited",
    area: "members",
    params: { email, role: input.role },
  })
  return done()
}

/** Sends an open invitation again, with a fresh week to accept it. */
export async function resendInvitation(id: string): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  const [row] = await getDb()
    .select({ email: schema.invitation.email, role: schema.invitation.role })
    .from(schema.invitation)
    .where(
      and(
        eq(schema.invitation.id, id),
        eq(schema.invitation.organizationId, tenant.organizationId)
      )
    )
    .limit(1)
  if (!row) return fail("generic")
  try {
    await getAuth().api.createInvitation({
      headers: await headers(),
      body: {
        email: row.email,
        role: row.role === "admin" ? "admin" : "member",
        organizationId: tenant.organizationId,
        resend: true,
      },
    })
  } catch (error) {
    return fail(errorOf(error))
  }
  return done()
}

export async function cancelInvitation(id: string): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  const [row] = await getDb()
    .select({ email: schema.invitation.email })
    .from(schema.invitation)
    .where(
      and(
        eq(schema.invitation.id, id),
        eq(schema.invitation.organizationId, tenant.organizationId)
      )
    )
    .limit(1)
  if (!row) return fail("generic")
  try {
    await getAuth().api.cancelInvitation({
      headers: await headers(),
      body: { invitationId: id },
    })
  } catch (error) {
    return fail(errorOf(error))
  }
  await recordChange(tenant, {
    action: "invitation.cancelled",
    area: "members",
    params: { email: row.email },
  })
  return done()
}

/** A member of the caller's workspace, with their name and role: what the trail says about them. */
async function memberOf(organizationId: string, memberId: string) {
  const [row] = await getDb()
    .select({ role: schema.member.role, name: schema.user.name })
    .from(schema.member)
    .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
    .where(
      and(
        eq(schema.member.id, memberId),
        eq(schema.member.organizationId, organizationId)
      )
    )
    .limit(1)
  return row ?? null
}

export async function changeRole(
  memberId: string,
  role: string
): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  if (role !== "member" && role !== "admin") return fail("generic")
  const before = await memberOf(tenant.organizationId, memberId)
  if (!before) return fail("generic")
  try {
    await getAuth().api.updateMemberRole({
      headers: await headers(),
      body: { memberId, role, organizationId: tenant.organizationId },
    })
  } catch (error) {
    return fail(errorOf(error))
  }
  if (before.role !== role)
    await recordChange(tenant, {
      action: "member.role",
      area: "members",
      params: { name: before.name, role },
      undo: { type: "role", memberId, role: before.role, name: before.name },
    })
  return done()
}

export async function removeMember(memberId: string): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  const before = await memberOf(tenant.organizationId, memberId)
  if (!before) return fail("generic")
  try {
    await getAuth().api.removeMember({
      headers: await headers(),
      body: {
        memberIdOrEmail: memberId,
        organizationId: tenant.organizationId,
      },
    })
  } catch (error) {
    return fail(errorOf(error))
  }
  await recordChange(tenant, {
    action: "member.removed",
    area: "members",
    params: { name: before.name },
  })
  return done()
}

/** H2: turns an optional module on or off for the whole workspace. The trail can turn it back. */
export async function toggleModule(
  id: string,
  on: boolean,
  /** Turning the browser off deletes its saved sign-ins: the workspace's name, typed (H6). */
  confirm?: string
): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  if (!isOptionalModule(id)) return fail("generic")
  const db = getDb()
  try {
    if (id === "browser" && !on) {
      const saved = await countWorkspaceBrowserIdentities(
        db,
        tenant.organizationId
      )
      if (saved > 0) {
        const workspace = await getSessionWorkspace()
        if (!workspace || String(confirm ?? "").trim() !== workspace.name)
          return fail("confirm")
        await deleteWorkspaceBrowserIdentities(db, tenant.organizationId)
      }
    }
    const changed = await setModule(
      db,
      tenant.organizationId,
      tenant.userId,
      id,
      on
    )
    if (changed)
      await recordChange(tenant, {
        action: on ? "module.on" : "module.off",
        area: "capabilities",
        params: { module: id },
        undo: { type: "module", module: id, on: on ? "false" : "true" },
      })
  } catch {
    return fail("generic")
  }
  revalidatePath("/admin/capabilities", "page")
  revalidatePath("/admin/audit", "page")
  return { ok: true }
}

/** H4: one kind of action's rule. The trail can put the previous rule back. */
export async function saveApprovalRule(
  action: string,
  rule: string
): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  if (!isApprovalAction(action) || !isApprovalRule(rule)) return fail("generic")
  try {
    const before = await setApprovalRule(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      action,
      rule
    )
    if (before !== rule)
      await recordChange(tenant, {
        action: "approval.rule",
        area: "approvals",
        params: { action, rule },
        undo: { type: "approval-rule", action, rule: before },
      })
  } catch {
    return fail("generic")
  }
  revalidatePath("/admin/approvals", "page")
  return { ok: true }
}

/** H4: one of the defaults (a new tool, how long a request waits, who answers). The trail can put it back. */
export async function saveApprovalDefault(
  setting: string,
  value: string
): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  if (!isApprovalSetting(setting) || !isApprovalChoice(setting, value))
    return fail("generic")
  try {
    const before = await setApprovalSetting(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      setting,
      value as never
    )
    if (before !== value)
      await recordChange(tenant, {
        action: "approval.default",
        area: "approvals",
        params: { setting, value },
        undo: { type: "approval-default", setting, value: before },
      })
  } catch {
    return fail("generic")
  }
  revalidatePath("/admin/approvals", "page")
  return { ok: true }
}

export type KeyResult =
  | { ok: true; status: "working" | "rejected" | "unreachable" }
  | { ok: false; error: string }

/** H3: seals and saves a provider's key, then checks it at once. The key is never sent back. */
export async function saveModelProviderKey(
  provider: string,
  key: string
): Promise<KeyResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isModelProvider(provider)) return { ok: false, error: "generic" }
  const secret = serverSecret()
  if (!secret) return { ok: false, error: "noSecret" }
  const db = getDb()
  try {
    const [me] = await db
      .select({ name: schema.user.name })
      .from(schema.user)
      .where(eq(schema.user.id, tenant.userId))
      .limit(1)
    const replaced = await saveProviderKey(
      db,
      secret,
      tenant.organizationId,
      { id: tenant.userId, name: me?.name ?? "" },
      provider,
      String(key ?? "")
    )
    await recordChange(tenant, {
      action: replaced ? "provider.replaced" : "provider.saved",
      area: "providers",
      params: { provider },
    })
  } catch (error) {
    if (error instanceof ProviderKeyInputError)
      return { ok: false, error: error.code === "empty" ? "empty" : "tooLong" }
    return { ok: false, error: "generic" }
  }
  const status = await checkProviderKey(tenant.organizationId, provider)
  revalidatePath("/admin/providers", "page")
  return { ok: true, status }
}

/** H3: checks a saved key again. */
export async function checkModelProvider(provider: string): Promise<KeyResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isModelProvider(provider)) return { ok: false, error: "generic" }
  const status = await checkProviderKey(tenant.organizationId, provider)
  revalidatePath("/admin/providers", "page")
  return { ok: true, status }
}

/** H3: deletes a provider's key; its jobs go back to Eve's own models. */
export async function removeModelProvider(
  provider: string
): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  if (!isModelProvider(provider)) return fail("generic")
  try {
    if (await removeProviderKey(getDb(), tenant.organizationId, provider))
      await recordChange(tenant, {
        action: "provider.removed",
        area: "providers",
        params: { provider },
      })
  } catch {
    return fail("generic")
  }
  revalidatePath("/admin/providers", "page")
  return { ok: true }
}

/** H3: which provider does a job (`default`: Eve's own models). The trail can put it back. */
export async function routeModelJob(
  job: string,
  provider: string
): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  const target = provider === "default" ? null : provider
  if (!isModelJob(job) || (target !== null && !isModelProvider(target)))
    return fail("generic")
  try {
    const before = await setModelRoute(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      job,
      target
    )
    if (before !== target)
      await recordChange(tenant, {
        action: "model.route",
        area: "providers",
        params: { job, provider: target ?? "default" },
        undo: { type: "route", job, provider: before ?? "default" },
      })
  } catch {
    return fail("notWorking")
  }
  revalidatePath("/admin/providers", "page")
  return { ok: true }
}

/**
 * H5: puts a change back, once. Only what the trail knows how to revert: a module's switch, the workspace's model, an
 * approval rule or default, a member's role (Better Auth checks that role change again). The undo is recorded too.
 */
export async function undoAuditEvent(id: string): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  const db = getDb()
  const event = await getAuditEvent(db, tenant.organizationId, id)
  if (!event?.undo) return fail("cannotUndo")
  if (event.undoneAt) return fail("alreadyUndone")
  const undo = event.undo
  try {
    if (undo.type === "module" && isOptionalModule(undo.module)) {
      await setModule(
        db,
        tenant.organizationId,
        tenant.userId,
        undo.module,
        undo.on === "true"
      )
    } else if (undo.type === "model") {
      await saveTenantSettings(db, tenant.organizationId, tenant.userId, {
        model: isTenantModel(undo.model) ? undo.model : null,
      })
    } else if (
      undo.type === "approval-rule" &&
      isApprovalAction(undo.action) &&
      isApprovalRule(undo.rule)
    ) {
      await setApprovalRule(
        db,
        tenant.organizationId,
        tenant.userId,
        undo.action,
        undo.rule
      )
    } else if (
      undo.type === "approval-default" &&
      isApprovalSetting(undo.setting) &&
      isApprovalChoice(undo.setting, undo.value)
    ) {
      await setApprovalSetting(
        db,
        tenant.organizationId,
        tenant.userId,
        undo.setting,
        undo.value as never
      )
    } else if (undo.type === "route" && isModelJob(undo.job)) {
      await setModelRoute(
        db,
        tenant.organizationId,
        tenant.userId,
        undo.job,
        isModelProvider(undo.provider) ? undo.provider : null
      )
    } else if (undo.type === "role" && undo.memberId && undo.role) {
      if (!(await memberOf(tenant.organizationId, undo.memberId)))
        return fail("memberGone")
      await getAuth().api.updateMemberRole({
        headers: await headers(),
        body: {
          memberId: undo.memberId,
          role: undo.role,
          organizationId: tenant.organizationId,
        },
      })
    } else {
      return fail("cannotUndo")
    }
  } catch (error) {
    return fail(errorOf(error))
  }
  if (!(await markAuditUndone(db, tenant.organizationId, id, tenant.userId)))
    return fail("alreadyUndone")
  await recordChange(tenant, {
    action: "audit.undone",
    area: event.area,
    params: { action: event.action, ...event.params },
  })
  revalidatePath("/admin", "layout")
  revalidatePath("/settings/appearance", "page")
  return { ok: true }
}
