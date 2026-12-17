import "server-only"

import { getDb, schema } from "@eve-super-agent/db"
import { eq } from "drizzle-orm"

import type { Role } from "@/lib/admin/data"
import { getSessionCaller } from "@/lib/session"

// What the invitation page (A5) shows before anyone signs in: the workspace, who invited and as what. The id is the
// secret: it travels only in the email sent to the invited address, so holding it is holding that mailbox.

export type InviteState = "open" | "expired" | "used" | "missing"

export type Invite = {
  id: string
  state: InviteState
  email: string
  role: Role
  workspace: string
  inviter: string
  /** The address already has an Eve account: no name to ask for. */
  hasAccount: boolean
  /** The address of whoever is signed in on this browser, if anyone. */
  signedInAs: string | null
}

export async function getInvite(id: string): Promise<Invite | null> {
  const db = getDb()
  const [row] = await db
    .select({
      id: schema.invitation.id,
      email: schema.invitation.email,
      role: schema.invitation.role,
      status: schema.invitation.status,
      expiresAt: schema.invitation.expiresAt,
      workspace: schema.organization.name,
      inviter: schema.user.name,
    })
    .from(schema.invitation)
    .innerJoin(
      schema.organization,
      eq(schema.organization.id, schema.invitation.organizationId)
    )
    .innerJoin(schema.user, eq(schema.user.id, schema.invitation.inviterId))
    .where(eq(schema.invitation.id, id))
    .limit(1)
  if (!row) return null
  const [account, caller] = await Promise.all([
    db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, row.email.toLowerCase()))
      .limit(1),
    getSessionCaller(),
  ])
  const state: InviteState =
    row.status === "accepted"
      ? "used"
      : row.status !== "pending"
        ? "missing"
        : row.expiresAt.getTime() < Date.now()
          ? "expired"
          : "open"
  return {
    id: row.id,
    state,
    email: row.email,
    role: row.role === "admin" || row.role === "owner" ? row.role : "member",
    workspace: row.workspace,
    inviter: row.inviter,
    hasAccount: account.length > 0,
    signedInAs: caller?.email ?? null,
  }
}
