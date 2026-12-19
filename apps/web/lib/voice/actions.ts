"use server"

import {
  endVoiceCall,
  getDb,
  getEnabledModules,
  isVoiceEndReason,
  startVoiceCall,
} from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

import { voiceEngineKind } from "./engine-kind"

// Starting and ending a voice call (C1) for the person in the workspace the session is active in. A call starts only
// when the Voice module is on and the deployment has a voice engine; its length is counted on the server.

export type CallResult =
  { ok: true; id: string } | { ok: false; error: "notReady" | "generic" }

export async function startCall(): Promise<CallResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const db = getDb()
  const modules = await getEnabledModules(db, tenant.organizationId)
  if (!modules.includes("voice") || voiceEngineKind() === null)
    return { ok: false, error: "notReady" }
  const id = await startVoiceCall(db, tenant.organizationId, tenant.userId)
  return { ok: true, id }
}

export async function endCall(
  id: string,
  reason: string
): Promise<{ seconds: number | null }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { seconds: null }
  const seconds = await endVoiceCall(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    String(id),
    isVoiceEndReason(reason) ? reason : "hung-up"
  )
  return { seconds }
}
