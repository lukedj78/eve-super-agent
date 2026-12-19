import "server-only"

import {
  getDb,
  getEnabledModules,
  VOICE_CALL_MINUTES,
} from "@eve-super-agent/db"

import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

import { voiceEngineKind, type VoiceEngineKind } from "./engine-kind"

// The call screen (C1) as the page needs it: whether a call can start here, and if not what is missing (the Voice
// module in Capabilities, the voice engine on this deployment), whether the person can turn the module on, and the cap.

export type VoicePage = {
  ready: boolean
  /** How this deployment hears the person; null when it has no voice engine. */
  engine: VoiceEngineKind | null
  missing: { module: boolean; engine: boolean }
  manager: boolean
  minutes: number
}

export async function getVoicePage(): Promise<VoicePage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const modules = await getEnabledModules(getDb(), tenant.organizationId)
  const engine = voiceEngineKind()
  const missing = {
    module: !modules.includes("voice"),
    engine: engine === null,
  }
  return {
    ready: !missing.module && !missing.engine,
    engine,
    missing,
    manager: isManager(tenant),
    minutes: VOICE_CALL_MINUTES,
  }
}
