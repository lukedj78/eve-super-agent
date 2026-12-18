import "server-only"

import {
  ACCESS_CHANNELS,
  getAccessPolicy,
  getDb,
  listWorkspaceChannels,
  parseNumberPool,
  schema,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { getTranslations } from "next-intl/server"

import type {
  ListedPerson,
  PlaceAccess,
  RoleAccess,
} from "@/components/screens/admin/h8-access"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// Who can use Eve (H8) as the page shows it: each role with how many people have it, each channel with where it is
// set up, and the people listed by name. Owners and admins only.

export type AccessPage = {
  roles: RoleAccess[]
  places: PlaceAccess[]
  people: ListedPerson[]
  /** Members and admins not listed yet: whom Add person offers. */
  candidates: { id: string; name: string; role: RoleAccess["role"] }[]
}

const asRole = (role: string): RoleAccess["role"] =>
  role === "owner" || role === "admin" ? role : "member"

/** H8, for owners and admins; null for a member. */
export async function getAccessPage(): Promise<AccessPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [policy, members, installed, t] = await Promise.all([
    getAccessPolicy(db, tenant.organizationId),
    db
      .select({
        id: schema.member.userId,
        role: schema.member.role,
        name: schema.user.name,
        email: schema.user.email,
      })
      .from(schema.member)
      .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
      .where(eq(schema.member.organizationId, tenant.organizationId)),
    listWorkspaceChannels(db, tenant.organizationId),
    getTranslations("Screens.H8"),
  ])
  const count = (role: string) =>
    members.filter((person) => asRole(person.role) === role).length
  const email = process.env.EVE_AGENT_EMAIL?.trim() ?? ""
  const numbers = parseNumberPool(process.env.EVE_MESSAGING_NUMBERS).length
  const detail = (channel: (typeof ACCESS_CHANNELS)[number]) => {
    if (channel === "email") return email || undefined
    if (channel === "texts")
      return numbers ? t("numbers", { count: numbers }) : undefined
    return installed.find((item) => item.kind === channel)?.account || undefined
  }
  const nameOf = (person: { name: string; email: string }) =>
    person.name || person.email
  return {
    roles: [
      { role: "owner", people: count("owner"), level: "approve" },
      { role: "admin", people: count("admin"), level: policy.roles.admin },
      { role: "member", people: count("member"), level: policy.roles.member },
      { role: "guest", level: policy.roles.guest },
    ],
    places: ACCESS_CHANNELS.map((channel) => ({
      id: channel,
      kind: channel,
      detail: detail(channel),
      who: policy.channels[channel],
    })),
    people: members
      .filter((person) => policy.people[person.id])
      .map((person) => ({
        id: person.id,
        name: nameOf(person),
        role: asRole(person.role),
        level: policy.people[person.id]!,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    candidates: members
      .filter((person) => person.role !== "owner" && !policy.people[person.id])
      .map((person) => ({
        id: person.id,
        name: nameOf(person),
        role: asRole(person.role),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }
}
