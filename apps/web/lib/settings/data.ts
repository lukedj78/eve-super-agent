import "server-only"

import { getDb, getTenantSettings, schema } from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { headers } from "next/headers"

import { getAuth } from "@/lib/auth"
import { getSessionTenant } from "@/lib/session"

// What the settings pages read (G1 profile, G4 appearance, A10 security). Always for the signed-in person: the session
// is read again from the database here, and every query is narrowed to their own id or their own workspace.

export type Profile = {
  name: string
  email: string
  /** IANA name chosen on the profile, or null for "the browser's own". */
  timezone: string | null
  workspace: string
  role: string
}

export type PasskeyRow = {
  id: string
  name: string | null
  deviceType: string
  backedUp: boolean
  /** ISO date. */
  createdAt: string
}

export type SessionRow = {
  id: string
  /** The browser's own User-Agent string, shortened to browser and system by the view. */
  userAgent: string | null
  ipAddress: string | null
  /** ISO dates. */
  createdAt: string
  updatedAt: string
  current: boolean
}

async function requireTenant() {
  const tenant = await getSessionTenant()
  // The (app) layout already sends anyone without a workspace away; this guards a direct call.
  if (!tenant) throw new Error("Not signed in")
  return tenant
}

export async function getProfile(): Promise<Profile> {
  const tenant = await requireTenant()
  const db = getDb()
  const [row] = await db
    .select({
      timezone: schema.user.timezone,
      workspace: schema.organization.name,
    })
    .from(schema.user)
    .innerJoin(
      schema.member,
      and(
        eq(schema.member.userId, schema.user.id),
        eq(schema.member.organizationId, tenant.organizationId)
      )
    )
    .innerJoin(
      schema.organization,
      eq(schema.organization.id, schema.member.organizationId)
    )
    .where(eq(schema.user.id, tenant.userId))
    .limit(1)
  return {
    name: tenant.name,
    email: tenant.email,
    timezone: row?.timezone ?? null,
    workspace: row?.workspace ?? "",
    role: tenant.role,
  }
}

export type Appearance = {
  model: string
  /** Owners and admins choose the workspace's model; members see it. */
  canChooseModel: boolean
  timezone: string | null
}

export async function getAppearance(): Promise<Appearance> {
  const tenant = await requireTenant()
  const db = getDb()
  const [settings, [user]] = await Promise.all([
    getTenantSettings(db, tenant.organizationId),
    db
      .select({ timezone: schema.user.timezone })
      .from(schema.user)
      .where(eq(schema.user.id, tenant.userId))
      .limit(1),
  ])
  return {
    model: settings.model,
    canChooseModel: tenant.role === "owner" || tenant.role === "admin",
    timezone: user?.timezone ?? null,
  }
}

export type Security = {
  email: string
  timezone: string | null
  passkeys: PasskeyRow[]
  sessions: SessionRow[]
}

export async function getSecurity(): Promise<Security> {
  const tenant = await requireTenant()
  const auth = getAuth()
  const requestHeaders = await headers()
  const db = getDb()
  const [passkeys, current, sessions, [user]] = await Promise.all([
    auth.api.listPasskeys({ headers: requestHeaders }),
    auth.api.getSession({ headers: requestHeaders }),
    // Read here rather than from Better Auth's list, which carries each session's token: the page needs only who and
    // where, and signing a session out goes through a server action by id.
    db
      .select({
        id: schema.session.id,
        userAgent: schema.session.userAgent,
        ipAddress: schema.session.ipAddress,
        createdAt: schema.session.createdAt,
        updatedAt: schema.session.updatedAt,
        expiresAt: schema.session.expiresAt,
      })
      .from(schema.session)
      .where(eq(schema.session.userId, tenant.userId)),
    db
      .select({ timezone: schema.user.timezone })
      .from(schema.user)
      .where(eq(schema.user.id, tenant.userId))
      .limit(1),
  ])
  const now = Date.now()
  return {
    email: tenant.email,
    timezone: user?.timezone ?? null,
    passkeys: passkeys
      .map((p) => ({
        id: p.id,
        name: p.name ?? null,
        deviceType: p.deviceType,
        backedUp: p.backedUp,
        createdAt: new Date(p.createdAt).toISOString(),
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    sessions: sessions
      .filter((s) => s.expiresAt.getTime() > now)
      .map((s) => ({
        id: s.id,
        userAgent: s.userAgent,
        ipAddress: s.ipAddress,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
        current: s.id === current?.session.id,
      }))
      .sort(
        (a, b) =>
          Number(b.current) - Number(a.current) ||
          b.updatedAt.localeCompare(a.updatedAt)
      ),
  }
}
