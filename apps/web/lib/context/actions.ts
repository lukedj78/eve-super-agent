"use server"

import {
  AgentContextInputError,
  getDb,
  saveAgentContext,
  saveAgentContextUses,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import type {
  AgentContext,
  AgentContextFailure,
  ContextUses,
} from "@/components/screens/settings/g3-agent-context"
import { getSessionTenant } from "@/lib/session"

// The agent context page's writes (G3): only the caller's own details, in the workspace the session is active in.

export type ContextResult = { ok: true } | ({ ok: false } & AgentContextFailure)

/** DD/MM/YYYY (or D/M/YYYY, or YYYY-MM-DD) as YYYY-MM-DD; null when it is not a date in either form. */
function isoBirthday(value: string): string | null {
  const text = value.trim()
  if (!text) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text)
  if (!match) return null
  const [, d, m, y] = match
  return `${y}-${m!.padStart(2, "0")}-${d!.padStart(2, "0")}`
}

export async function saveContext(input: AgentContext): Promise<ContextResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const birthday = isoBirthday(String(input.birthday ?? ""))
  if (birthday === null)
    return { ok: false, field: "birthday", error: "birthday" }
  try {
    await saveAgentContext(getDb(), tenant.organizationId, tenant.userId, {
      agentName: String(input.agentName ?? ""),
      yourName: String(input.yourName ?? ""),
      about: String(input.about ?? ""),
      email: String(input.email ?? ""),
      phone: String(input.phone ?? ""),
      address: String(input.address ?? ""),
      birthday,
    })
  } catch (error) {
    if (error instanceof AgentContextInputError)
      return {
        ok: false,
        field: error.field,
        error:
          error.code === "tooLong"
            ? error.field === "about"
              ? "tooLongAbout"
              : "tooLong"
            : error.code,
      }
    return { ok: false, error: "generic" }
  }
  revalidatePath("/settings/context", "page")
  return { ok: true }
}

export async function saveContextUses(
  uses: ContextUses
): Promise<ContextResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  try {
    await saveAgentContextUses(getDb(), tenant.organizationId, tenant.userId, {
      address: uses.address === true,
      birthday: uses.birthday === true,
      learn: uses.learn === true,
    })
  } catch {
    return { ok: false, error: "generic" }
  }
  revalidatePath("/settings/context", "page")
  return { ok: true }
}
