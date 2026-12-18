import { and, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { agentContext } from "./schema/agent-context.ts"

// A person's agent context (G3), in one workspace. Only the person reads and writes it: every query is keyed on the
// workspace and the person the session verified.

export type AgentContextDetails = {
  agentName: string
  yourName: string
  about: string
  email: string
  phone: string
  address: string
  /** YYYY-MM-DD, or empty. */
  birthday: string
}

export type AgentContextUses = {
  address: boolean
  birthday: boolean
  learn: boolean
}

export type AgentContextRecord = {
  details: AgentContextDetails
  uses: AgentContextUses
  /** Saved at least once. */
  saved: boolean
}

export const AGENT_CONTEXT_ABOUT_MAX = 2000
export const AGENT_CONTEXT_FIELD_MAX = 200

export class AgentContextInputError extends Error {
  readonly code: "tooLong" | "email" | "birthday"
  readonly field: keyof AgentContextDetails
  constructor(
    code: "tooLong" | "email" | "birthday",
    field: keyof AgentContextDetails
  ) {
    super(`Agent context: ${code} in ${field}`)
    this.code = code
    this.field = field
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** A real day in the past, as YYYY-MM-DD. */
export function isBirthday(value: string, today: Date = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [, y, m, d] = match.map(Number) as [number, number, number, number]
  const date = new Date(Date.UTC(y, m - 1, d))
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d &&
    y >= 1900 &&
    date.getTime() <= today.getTime()
  )
}

export const DEFAULT_AGENT_CONTEXT_USES: AgentContextUses = {
  address: false,
  birthday: false,
  learn: true,
}

const where = (organizationId: string, userId: string) =>
  and(
    eq(agentContext.organizationId, organizationId),
    eq(agentContext.userId, userId)
  )

export async function getAgentContext(
  db: Db,
  organizationId: string,
  userId: string
): Promise<AgentContextRecord | null> {
  const [row] = await db
    .select()
    .from(agentContext)
    .where(where(organizationId, userId))
    .limit(1)
  if (!row) return null
  return {
    details: {
      agentName: row.agentName,
      yourName: row.yourName,
      about: row.about,
      email: row.email,
      phone: row.phone,
      address: row.address,
      birthday: row.birthday,
    },
    uses: {
      address: row.useAddress,
      birthday: row.useBirthday,
      learn: row.learn,
    },
    saved: true,
  }
}

/** Saves the person's details, trimmed and checked. Throws `AgentContextInputError` for input to fix. */
export async function saveAgentContext(
  db: Db,
  organizationId: string,
  userId: string,
  input: AgentContextDetails
): Promise<void> {
  const details = Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, String(value).trim()])
  ) as AgentContextDetails
  for (const [key, value] of Object.entries(details) as [
    keyof AgentContextDetails,
    string,
  ][]) {
    const max =
      key === "about" ? AGENT_CONTEXT_ABOUT_MAX : AGENT_CONTEXT_FIELD_MAX
    if (value.length > max) throw new AgentContextInputError("tooLong", key)
  }
  if (details.email && !EMAIL.test(details.email))
    throw new AgentContextInputError("email", "email")
  if (details.birthday && !isBirthday(details.birthday))
    throw new AgentContextInputError("birthday", "birthday")
  await db
    .insert(agentContext)
    .values({ organizationId, userId, ...details })
    .onConflictDoUpdate({
      target: [agentContext.organizationId, agentContext.userId],
      set: details,
    })
}

/** Sets what Eve may use; the details stay as they are. */
export async function saveAgentContextUses(
  db: Db,
  organizationId: string,
  userId: string,
  uses: AgentContextUses
): Promise<void> {
  const values = {
    useAddress: !!uses.address,
    useBirthday: !!uses.birthday,
    learn: !!uses.learn,
  }
  await db
    .insert(agentContext)
    .values({ organizationId, userId, ...values })
    .onConflictDoUpdate({
      target: [agentContext.organizationId, agentContext.userId],
      set: values,
    })
}
