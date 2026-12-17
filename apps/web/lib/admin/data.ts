import "server-only"

import { getDb, schema } from "@eve-super-agent/db"
import { and, asc, desc, eq, max } from "drizzle-orm"

import { getSessionTenant } from "@/lib/session"

// What the members page reads (H1): the people of the caller's workspace and its open invitations. Every query is
// narrowed to the workspace the session is active in, read again from the database for this request.

export type Role = "owner" | "admin" | "member"

export type MemberRow = {
  id: string
  userId: string
  name: string
  email: string
  role: Role
  /** ISO dates. */
  joinedAt: string
  lastActiveAt: string | null
  you: boolean
}

export type InvitationRow = {
  id: string
  email: string
  role: Role
  /** ISO date. */
  expiresAt: string
  expired: boolean
  invitedBy: string
}

export type Members = {
  workspace: string
  /** The caller's own role: owners and admins manage, members only see the list. */
  viewerRole: Role
  members: MemberRow[]
  invitations: InvitationRow[]
}

const asRole = (role: string | null): Role =>
  role === "owner" || role === "admin" ? role : "member"

export async function getMembers(): Promise<Members> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const org = tenant.organizationId
  const lastSeen = db
    .select({
      userId: schema.session.userId,
      at: max(schema.session.updatedAt).as("at"),
    })
    .from(schema.session)
    .groupBy(schema.session.userId)
    .as("last_seen")
  const [workspace, members, invitations] = await Promise.all([
    db
      .select({ name: schema.organization.name })
      .from(schema.organization)
      .where(eq(schema.organization.id, org))
      .limit(1),
    db
      .select({
        id: schema.member.id,
        userId: schema.user.id,
        name: schema.user.name,
        email: schema.user.email,
        role: schema.member.role,
        joinedAt: schema.member.createdAt,
        lastActiveAt: lastSeen.at,
      })
      .from(schema.member)
      .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
      .leftJoin(lastSeen, eq(lastSeen.userId, schema.member.userId))
      .where(eq(schema.member.organizationId, org))
      .orderBy(asc(schema.member.createdAt)),
    db
      .select({
        id: schema.invitation.id,
        email: schema.invitation.email,
        role: schema.invitation.role,
        expiresAt: schema.invitation.expiresAt,
        invitedBy: schema.user.name,
      })
      .from(schema.invitation)
      .innerJoin(schema.user, eq(schema.user.id, schema.invitation.inviterId))
      .where(
        and(
          eq(schema.invitation.organizationId, org),
          eq(schema.invitation.status, "pending")
        )
      )
      .orderBy(desc(schema.invitation.createdAt)),
  ])
  const now = Date.now()
  return {
    workspace: workspace[0]?.name ?? "",
    viewerRole: asRole(tenant.role),
    members: members.map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.name,
      email: m.email,
      role: asRole(m.role),
      joinedAt: m.joinedAt.toISOString(),
      lastActiveAt: m.lastActiveAt
        ? new Date(m.lastActiveAt as unknown as string).toISOString()
        : null,
      you: m.userId === tenant.userId,
    })),
    invitations: invitations.map((i) => ({
      id: i.id,
      email: i.email,
      role: asRole(i.role),
      expiresAt: i.expiresAt.toISOString(),
      expired: i.expiresAt.getTime() < now,
      invitedBy: i.invitedBy,
    })),
  }
}
