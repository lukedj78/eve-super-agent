import "server-only"

import {
  claimAgentNumber,
  formatPhoneNumber,
  getAgentContext,
  getDb,
  parseNumberPool,
  schema,
} from "@eve-super-agent/db"
import { and, eq, inArray } from "drizzle-orm"

import type {
  AgentNumber,
  AgentNumberState,
} from "@/components/screens/settings/g6-agent-number"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// The agent number page (G6): the person's number in the active workspace, taken from the numbers the deployment owns
// (`EVE_MESSAGING_NUMBERS`) when they have none and it is their turn; the contact card from their Agent context (G3).

export const numberPool = () =>
  parseNumberPool(process.env.EVE_MESSAGING_NUMBERS)

/** The address on the contact card, when the deployment gives Eve one. */
const agentEmail = () => {
  const value = process.env.EVE_AGENT_EMAIL?.trim() ?? ""
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : undefined
}

export type AgentNumberPage = {
  state: AgentNumberState
  agent?: AgentNumber
  /** E.164, for `sms:` and the clipboard. */
  dial?: string
  admin: boolean
  /** Owners and admins of the workspace, for "Ask an admin". */
  admins: string[]
}

export async function getAgentNumberPage(): Promise<AgentNumberPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const { organizationId, userId } = tenant
  const db = getDb()
  const pool = numberPool()
  const admin = isManager(tenant)
  const admins = async () =>
    (
      await db
        .select({ email: schema.user.email })
        .from(schema.member)
        .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
        .where(
          and(
            eq(schema.member.organizationId, organizationId),
            inArray(schema.member.role, ["owner", "admin"])
          )
        )
    ).map((row) => row.email)
  if (pool.length === 0)
    return {
      state: "setup-required",
      admin,
      admins: admin ? [] : await admins(),
    }
  const claim = await claimAgentNumber(db, pool, organizationId, userId)
  if (claim.status === "waiting")
    return { state: "unavailable", admin, admins: [] }
  const [context, [workspace]] = await Promise.all([
    getAgentContext(db, organizationId, userId),
    db
      .select({ name: schema.organization.name })
      .from(schema.organization)
      .where(eq(schema.organization.id, organizationId))
      .limit(1),
  ])
  const { number, texts, calls, verifiedPhone } = claim.record
  const yourPhone = context?.details.phone.trim() ?? ""
  return {
    state: "ready",
    dial: number,
    admin,
    admins: [],
    agent: {
      number: formatPhoneNumber(number),
      yourPhone,
      phoneVerified:
        verifiedPhone !== null &&
        parseNumberPool(yourPhone)[0] === verifiedPhone,
      card: {
        name: context?.details.agentName.trim() || "Eve",
        email: agentEmail(),
        organisation: workspace?.name ?? "",
      },
      texts,
      calls,
    },
  }
}

/** The contact card as a vCard 3.0 file: what phones import as a contact. */
export function contactCard(card: {
  name: string
  organisation: string
  number: string
  email?: string
}): string {
  const escape = (value: string) => value.replace(/([\\,;])/g, "\\$1")
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escape(card.name)}`,
    `N:${escape(card.name)};;;;`,
    card.organisation && `ORG:${escape(card.organisation)}`,
    `TEL;TYPE=CELL:${card.number}`,
    card.email && `EMAIL;TYPE=INTERNET:${card.email}`,
    "END:VCARD",
    "",
  ]
    .filter((line) => line !== undefined && line !== "")
    .join("\r\n")
    .concat("\r\n")
}
