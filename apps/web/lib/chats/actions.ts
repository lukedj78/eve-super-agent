"use server"

import {
  getDb,
  isChatDevice,
  isChatShared,
  recordChat,
  shareChat,
  stopSharingChat,
} from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// The chat's writes to the workspace's records: a web chat recorded as it starts and as the person writes (B17), and a
// read-only copy shared with the workspace or no longer (B14). The conversation itself stays with the agent.

/**
 * Records the person's chat; `sent` when they just sent a message, `device` where Eve works in it (B1, kept from the
 * first time). Quiet on failure: the chat goes on regardless.
 */
export async function noteChat(
  id: string,
  title: string,
  sent: boolean,
  device?: string
): Promise<void> {
  const tenant = await getSessionTenant()
  if (!tenant || typeof id !== "string" || !id) return
  await recordChat(getDb(), tenant.organizationId, tenant.userId, id, {
    title: String(title ?? ""),
    sent: sent === true,
    ...(isChatDevice(device) ? { device } : {}),
  }).catch(() => false)
}

export type ShareResult = { ok: true; token: string } | { ok: false }

/** Shares a read-only copy of the person's conversation as it is now; the token of its link. */
export async function shareCopy(
  id: string,
  title: string,
  turns: unknown
): Promise<ShareResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  const db = getDb()
  // A chat opened before it was recorded is recorded now, so its copy has a conversation to belong to.
  await recordChat(db, tenant.organizationId, tenant.userId, String(id), {
    title: String(title ?? ""),
  })
  const token = await shareChat(
    db,
    tenant.organizationId,
    tenant.userId,
    String(id),
    String(title ?? ""),
    turns
  )
  return token ? { ok: true, token } : { ok: false }
}

export async function stopSharing(id: string): Promise<{ ok: boolean }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  await stopSharingChat(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    String(id)
  )
  return { ok: true }
}

/** Whether the person shares a copy of this conversation now, for the chat's Share menu. */
export async function isSharing(id: string): Promise<boolean> {
  const tenant = await getSessionTenant()
  if (!tenant) return false
  return isChatShared(getDb(), tenant.organizationId, tenant.userId, String(id))
}
