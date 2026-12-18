import "server-only"

import {
  getDb,
  getSkill,
  listSkills,
  type SkillRecord,
  type SkillSummary,
} from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// What the skills page reads (F4): the workspace's skills and the one open, read again for this request from the
// workspace the session is active in.

export type SkillsPage = {
  skills: SkillSummary[]
  selected: SkillRecord | null
  /** Owners and admins write skills; members read them. */
  canEdit: boolean
}

export async function getSkillsPage(selectedId?: string): Promise<SkillsPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const skills = await listSkills(db, tenant.organizationId)
  const id =
    skills.find((skill) => skill.id === selectedId)?.id ?? skills[0]?.id
  return {
    skills,
    selected: id ? await getSkill(db, tenant.organizationId, id) : null,
    canEdit: tenant.role === "owner" || tenant.role === "admin",
  }
}
