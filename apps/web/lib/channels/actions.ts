"use server"

import {
  getDb,
  isInstalledChannelKind,
  readWorkspaceChannelSecret,
  removeWorkspaceChannel,
  setWorkspaceChannelStatus,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { checkChannel, uninstallChannel } from "@/lib/channels/apps"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

// H7's writes, for owners and admins in the workspace the session is active in. Adding a channel happens on the
// service's page (the start and callback routes); here a channel is checked again, with a free read-only call, or
// removed, which also tells the service to forget Eve's access.

export type ChannelCheckResult =
  | { ok: true; outcome: "passed"; account: string }
  | { ok: true; outcome: "rejected" | "unreachable" }
  | { ok: false; error: string }

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

const done = () => revalidatePath("/admin/channels", "page")

export async function checkWorkspaceChannel(
  kind: string
): Promise<ChannelCheckResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isInstalledChannelKind(kind)) return { ok: false, error: "generic" }
  const secret = serverSecret()
  if (!secret) return { ok: false, error: "notConfigured" }
  const db = getDb()
  try {
    const stored = await readWorkspaceChannelSecret(
      db,
      secret,
      tenant.organizationId,
      kind
    )
    if (!stored) return { ok: false, error: "generic" }
    const check = await checkChannel(kind, stored)
    if (check.outcome === "passed")
      await setWorkspaceChannelStatus(
        db,
        tenant.organizationId,
        kind,
        "connected",
        check.account,
        check.externalId
      )
    if (check.outcome === "rejected")
      await setWorkspaceChannelStatus(
        db,
        tenant.organizationId,
        kind,
        "expired"
      )
    done()
    return check.outcome === "passed"
      ? { ok: true, outcome: "passed", account: check.account }
      : { ok: true, outcome: check.outcome }
  } catch {
    return { ok: false, error: "generic" }
  }
}

export async function removeChannel(
  kind: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isInstalledChannelKind(kind)) return { ok: false, error: "generic" }
  const secret = serverSecret()
  if (!secret) return { ok: false, error: "notConfigured" }
  try {
    const removed = await removeWorkspaceChannel(
      getDb(),
      secret,
      tenant.organizationId,
      kind
    )
    if (removed) {
      await uninstallChannel(kind, removed)
      await recordChange(tenant, {
        action: "channel.removed",
        area: "channels",
        params: { channel: kind },
      })
    }
    done()
    return { ok: true }
  } catch {
    return { ok: false, error: "generic" }
  }
}
