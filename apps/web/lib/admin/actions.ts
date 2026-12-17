"use server"

import { getDb, schema } from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"

import { getAuth } from "@/lib/auth"
import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The members page's writes (H1). Owners and admins only, in the workspace the session is active in; Better Auth's
// organization plugin checks the same permissions again (an admin cannot touch an owner). The answer names a message
// key (Admin.errors), never a technical message.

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
  if (!(await manager())) return fail("notAllowed")
  try {
    await getAuth().api.cancelInvitation({
      headers: await headers(),
      body: { invitationId: id },
    })
  } catch (error) {
    return fail(errorOf(error))
  }
  return done()
}

export async function changeRole(
  memberId: string,
  role: string
): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
  if (role !== "member" && role !== "admin") return fail("generic")
  try {
    await getAuth().api.updateMemberRole({
      headers: await headers(),
      body: { memberId, role, organizationId: tenant.organizationId },
    })
  } catch (error) {
    return fail(errorOf(error))
  }
  return done()
}

export async function removeMember(memberId: string): Promise<ActionResult> {
  const tenant = await manager()
  if (!tenant) return fail("notAllowed")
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
  return done()
}
