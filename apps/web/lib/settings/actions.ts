"use server"

import { isSafeDisplayName, isTimeZone } from "@eve-super-agent/auth"
import {
  getDb,
  getTenantSettings,
  isTenantModel,
  saveTenantSettings,
  schema,
} from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"

import { recordChange } from "@/lib/admin/audit"
import { getAuth } from "@/lib/auth"
import { getSessionTenant } from "@/lib/session"

// The settings pages' writes. Each one reads the session again and acts only on the caller's own account, or on their
// workspace when their role allows it. The answer names a message key (Settings.errors), never a technical message.

export type ActionResult = { ok: true } | { ok: false; error: string }

const fail = (error: string): ActionResult => ({ ok: false, error })

/** G1: the display name and the time zone. The address is the sign-in identity and does not change here. */
export async function saveProfile(input: {
  name: string
  timezone: string | null
}): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  const name = input.name.trim()
  if (!name) return fail("nameRequired")
  if (!isSafeDisplayName(name)) return fail("invalidName")
  if (input.timezone !== null && !isTimeZone(input.timezone))
    return fail("invalidTimezone")
  try {
    await getAuth().api.updateUser({
      headers: await headers(),
      body: { name, timezone: input.timezone },
    })
  } catch {
    return fail("generic")
  }
  // The name shows in the sidebar's menu and in the greeting: every page of the shell reads it again.
  revalidatePath("/", "layout")
  return { ok: true }
}

/** G4: the workspace's model. Owners and admins only; the agent reads it on the next turn. */
export async function saveWorkspaceModel(model: string): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  if (tenant.role !== "owner" && tenant.role !== "admin")
    return fail("notAllowed")
  if (!isTenantModel(model)) return fail("generic")
  try {
    const db = getDb()
    const before = await getTenantSettings(db, tenant.organizationId)
    await saveTenantSettings(db, tenant.organizationId, tenant.userId, {
      model,
    })
    // The trail can put the previous model back (H5).
    if (before.model !== model)
      await recordChange(tenant, {
        action: "model.changed",
        area: "settings",
        params: { model },
        undo: { type: "model", model: before.model },
      })
  } catch {
    return fail("generic")
  }
  revalidatePath("/settings/appearance", "page")
  return { ok: true }
}

/** A10: signs out one of the caller's other sessions, by id. The token never leaves the server. */
export async function signOutSession(id: string): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  const auth = getAuth()
  const requestHeaders = await headers()
  const [row] = await getDb()
    .select({ token: schema.session.token })
    .from(schema.session)
    .where(
      and(eq(schema.session.id, id), eq(schema.session.userId, tenant.userId))
    )
    .limit(1)
  if (!row) return fail("generic")
  const current = await auth.api.getSession({ headers: requestHeaders })
  if (current?.session.id === id) return fail("currentSession")
  try {
    await auth.api.revokeSession({
      headers: requestHeaders,
      body: { token: row.token },
    })
  } catch {
    return fail("generic")
  }
  revalidatePath("/settings/security", "page")
  return { ok: true }
}

/** A10: signs out every session of the caller but this one. */
export async function signOutOtherSessions(): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  try {
    await getAuth().api.revokeOtherSessions({ headers: await headers() })
  } catch {
    return fail("generic")
  }
  revalidatePath("/settings/security", "page")
  return { ok: true }
}
