import "server-only"

import {
  getDb,
  getMemorySettings,
  listPersonalMemories,
  listTeamMemories,
  type MemorySettingsRecord,
  type PersonalMemory,
  type TeamMemoryRecord,
} from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// What the memory pages read (F1, F2): the caller's own facts and settings, and the workspace's team facts, for the
// workspace the session is active in, read again from the database for this request.

export type PersonalMemoryPage = {
  memories: PersonalMemory[]
  settings: MemorySettingsRecord
}

export async function getPersonalMemoryPage(): Promise<PersonalMemoryPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const [memories, settings] = await Promise.all([
    listPersonalMemories(db, tenant.organizationId, tenant.userId),
    getMemorySettings(db, tenant.organizationId, tenant.userId),
  ])
  return { memories, settings }
}

export type TeamMemoryPage = {
  memories: TeamMemoryRecord[]
  suggestions: TeamMemoryRecord[]
  /** Owners and admins change team memory; members only read it. */
  canEdit: boolean
}

export async function getTeamMemoryPage(): Promise<TeamMemoryPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const canEdit = tenant.role === "owner" || tenant.role === "admin"
  const [memories, suggestions] = await Promise.all([
    listTeamMemories(db, tenant.organizationId, "active"),
    canEdit
      ? listTeamMemories(db, tenant.organizationId, "suggested")
      : Promise.resolve([]),
  ])
  return { memories, suggestions, canEdit }
}
