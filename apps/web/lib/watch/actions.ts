"use server"

import {
  getDb,
  isWatchMode,
  setWatchDefaults,
  setWatchMode,
  watchChannel,
  WatchInputError,
  type WatchDefaults,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// H10's writes, for owners and admins in the workspace the session is active in; each one in the audit trail.

export type WatchResult = { ok: true } | { ok: false; error: string }

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

const done = (): WatchResult => {
  revalidatePath("/admin/watch", "page")
  return { ok: true }
}

export async function addWatchedChannel(
  name: string,
  purpose: string
): Promise<WatchResult & { name?: string }> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const made = await watchChannel(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      { name: String(name ?? ""), purpose: String(purpose ?? "") }
    )
    await recordChange(tenant, {
      action: "watch.added",
      area: "watch",
      params: { name: made.name },
    })
    done()
    return { ok: true, name: made.name }
  } catch (error) {
    if (error instanceof WatchInputError)
      return { ok: false, error: error.field }
    return { ok: false, error: "generic" }
  }
}

export async function changeWatchMode(
  id: string,
  mode: string
): Promise<WatchResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isWatchMode(mode)) return { ok: false, error: "generic" }
  try {
    const changed = await setWatchMode(
      getDb(),
      tenant.organizationId,
      String(id),
      mode
    )
    if (!changed) return { ok: false, error: "gone" }
    if (changed.before !== mode)
      await recordChange(tenant, {
        action: "watch.mode",
        area: "watch",
        params: { name: changed.name, mode },
      })
    return done()
  } catch {
    return { ok: false, error: "generic" }
  }
}

export async function changeRunbook(
  change: Partial<
    Omit<WatchDefaults, "collect"> & {
      collect: readonly WatchDefaults["collect"][number][]
    }
  >
): Promise<WatchResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    await setWatchDefaults(getDb(), tenant.organizationId, tenant.userId, {
      ...change,
      collect: change.collect ? [...change.collect] : undefined,
    })
    await recordChange(tenant, { action: "watch.defaults", area: "watch" })
    return done()
  } catch (error) {
    if (error instanceof WatchInputError)
      return { ok: false, error: error.field }
    return { ok: false, error: "generic" }
  }
}
