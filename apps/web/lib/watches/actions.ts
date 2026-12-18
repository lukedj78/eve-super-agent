"use server"

import {
  createPageWatch,
  getDb,
  PageWatchInputError,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The watches page's write (E10): a watch for the person who sets it, in the workspace the session is active in. The
// answer names a message key (Screens.E10.errors), never a technical message.

export async function addWatch(input: {
  what: string
  condition: string
  every: string
}): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  try {
    await createPageWatch(getDb(), tenant.organizationId, tenant.userId, {
      what: String(input.what ?? ""),
      condition: String(input.condition ?? ""),
      every: String(input.every ?? ""),
    })
  } catch (error) {
    if (error instanceof PageWatchInputError)
      return { ok: false, error: error.code }
    console.error("[watches] write failed", error)
    return { ok: false, error: "generic" }
  }
  revalidatePath("/watches", "page")
  return { ok: true }
}
