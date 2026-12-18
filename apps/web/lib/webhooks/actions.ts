"use server"

import {
  createWebhook,
  deleteWebhook,
  getDb,
  rotateWebhookToken,
  setWebhookState,
  WebhookInputError,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"
import { webhookPath } from "@/lib/webhooks/data"

// H9's writes, for owners and admins in the workspace the session is active in. Each change goes into the audit
// trail. A token comes back whole only from create and rotate, for the page to show it once.

export type TokenResult =
  | { ok: true; endpoint: string; token: string; path: string }
  | { ok: false; error: string }
export type WebhookResult = { ok: true } | { ok: false; error: string }

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

const done = () => revalidatePath("/admin/webhooks", "page")

export async function createEndpoint(
  name: string,
  starts: string
): Promise<TokenResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const made = await createWebhook(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      { name: String(name ?? ""), starts: String(starts ?? "") }
    )
    await recordChange(tenant, {
      action: "webhook.created",
      area: "webhooks",
      params: { name: made.name },
    })
    done()
    return {
      ok: true,
      endpoint: made.name,
      token: made.token,
      path: webhookPath(made.id),
    }
  } catch (error) {
    if (error instanceof WebhookInputError)
      return { ok: false, error: error.field }
    return { ok: false, error: "generic" }
  }
}

export async function rotateEndpointToken(id: string): Promise<TokenResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const rotated = await rotateWebhookToken(
      getDb(),
      tenant.organizationId,
      String(id)
    )
    if (!rotated) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: "webhook.rotated",
      area: "webhooks",
      params: { name: rotated.name },
    })
    done()
    return {
      ok: true,
      endpoint: rotated.name,
      token: rotated.token,
      path: webhookPath(String(id)),
    }
  } catch {
    return { ok: false, error: "generic" }
  }
}

export async function pauseEndpoint(
  id: string,
  paused: boolean
): Promise<WebhookResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const name = await setWebhookState(
      getDb(),
      tenant.organizationId,
      String(id),
      paused ? "paused" : "active"
    )
    if (!name) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: paused ? "webhook.paused" : "webhook.resumed",
      area: "webhooks",
      params: { name },
    })
    done()
    return { ok: true }
  } catch {
    return { ok: false, error: "generic" }
  }
}

export async function deleteEndpoint(id: string): Promise<WebhookResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const name = await deleteWebhook(getDb(), tenant.organizationId, String(id))
    if (!name) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: "webhook.deleted",
      area: "webhooks",
      params: { name },
    })
    done()
    return { ok: true }
  } catch {
    return { ok: false, error: "generic" }
  }
}
