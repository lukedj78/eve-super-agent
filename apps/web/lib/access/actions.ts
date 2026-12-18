"use server"

import {
  getDb,
  isAccessChannel,
  isAccessLevel,
  isAccessRole,
  isAccessWho,
  schema,
  setChannelAccess,
  setPersonAccess,
  setRoleAccess,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// H8's writes, for owners and admins in the workspace the session is active in. Each change holds at once and goes to
// the audit trail.

export type AccessResult = { ok: true } | { ok: false; error: string }

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

const done = (): AccessResult => {
  revalidatePath("/admin/access", "page")
  return { ok: true }
}

export async function setRoleLevel(
  role: string,
  level: string
): Promise<AccessResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isAccessRole(role) || !isAccessLevel(level))
    return { ok: false, error: "generic" }
  try {
    const before = await setRoleAccess(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      role,
      level
    )
    if (before !== level)
      await recordChange(tenant, {
        action: "access.role",
        area: "access",
        params: { role, level },
      })
    return done()
  } catch {
    return { ok: false, error: "generic" }
  }
}

export async function setChannelWho(
  channel: string,
  who: string
): Promise<AccessResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isAccessChannel(channel) || !isAccessWho(who))
    return { ok: false, error: "generic" }
  try {
    const before = await setChannelAccess(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      channel,
      who
    )
    if (before !== who)
      await recordChange(tenant, {
        action: "access.channel",
        area: "access",
        params: { channel, who },
      })
    return done()
  } catch {
    return { ok: false, error: "generic" }
  }
}

/** Lists a person with their own level, or takes them off the list (`role`). */
export async function setPersonLevel(
  userId: string,
  level: string
): Promise<AccessResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (level !== "role" && !isAccessLevel(level))
    return { ok: false, error: "generic" }
  const db = getDb()
  try {
    const result = await setPersonAccess(
      db,
      tenant.organizationId,
      tenant.userId,
      String(userId),
      level === "role" ? null : level
    )
    if (!result.ok) return { ok: false, error: "notMember" }
    const [person] = await db
      .select({ name: schema.user.name, email: schema.user.email })
      .from(schema.user)
      .where(eq(schema.user.id, String(userId)))
      .limit(1)
    const name = person?.name || person?.email || ""
    if (level === "role") {
      if (result.before)
        await recordChange(tenant, {
          action: "access.person.removed",
          area: "access",
          params: { name },
        })
    } else if (result.before !== level)
      await recordChange(tenant, {
        action: "access.person",
        area: "access",
        params: { name, level },
      })
    return done()
  } catch {
    return { ok: false, error: "generic" }
  }
}
