"use server"

import {
  addSource,
  getDb,
  listIntegrations,
  listWorkspaceChannels,
  removeSource,
  retrySource,
  SourceInputError,
  updateSource,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// Sources' writes (F6), for owners and admins in the workspace the session is active in. A Notion source needs the
// person's own Notion connection, Slack channels need Slack added to the workspace. The answer names a key of
// Screens.F6.errors.

export type SourceResult = { ok: true } | { ok: false; error: string }

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

const done = (): SourceResult => {
  revalidatePath("/knowledge/sources", "page")
  return { ok: true }
}

export async function addKnowledgeSource(draft: {
  kind: string
  name: string
  location: string
  audience: string
}): Promise<SourceResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  const db = getDb()
  try {
    if (draft?.kind === "notion") {
      const mine = await listIntegrations(
        db,
        tenant.organizationId,
        tenant.userId
      )
      if (
        !mine.some(
          (item) => item.service === "notion" && item.status === "connected"
        )
      )
        return { ok: false, error: "notion" }
    }
    if (draft?.kind === "channels") {
      const installed = await listWorkspaceChannels(db, tenant.organizationId)
      if (!installed.some((item) => item.kind === "slack"))
        return { ok: false, error: "slack" }
    }
    const made = await addSource(db, tenant.organizationId, tenant.userId, {
      kind: String(draft?.kind ?? ""),
      name: String(draft?.name ?? ""),
      location: String(draft?.location ?? ""),
      audience: String(draft?.audience ?? ""),
    })
    await recordChange(tenant, {
      action: "source.added",
      area: "sources",
      params: { name: made.name },
    })
    return done()
  } catch (error) {
    if (error instanceof SourceInputError)
      return { ok: false, error: error.field }
    return { ok: false, error: "generic" }
  }
}

export async function editKnowledgeSource(
  id: string,
  change: { name: string; audience: string; paused: boolean }
): Promise<SourceResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const changed = await updateSource(
      getDb(),
      tenant.organizationId,
      String(id),
      {
        name: String(change?.name ?? ""),
        audience: String(change?.audience ?? ""),
        paused: Boolean(change?.paused),
      }
    )
    return changed ? done() : { ok: false, error: "gone" }
  } catch (error) {
    if (error instanceof SourceInputError)
      return { ok: false, error: error.field }
    return { ok: false, error: "generic" }
  }
}

export async function retryKnowledgeSource(id: string): Promise<SourceResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    return (await retrySource(getDb(), tenant.organizationId, String(id)))
      ? done()
      : { ok: false, error: "gone" }
  } catch {
    return { ok: false, error: "generic" }
  }
}

export async function removeKnowledgeSource(id: string): Promise<SourceResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const removed = await removeSource(
      getDb(),
      tenant.organizationId,
      String(id)
    )
    if (!removed) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: "source.removed",
      area: "sources",
      params: { name: removed.name },
    })
    return done()
  } catch {
    return { ok: false, error: "generic" }
  }
}
