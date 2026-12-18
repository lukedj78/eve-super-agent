"use server"

import { forgetWorkstream, getDb } from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The ongoing work page's one write (F11): the person makes Eve forget a piece of work of theirs, in the workspace the
// session is active in. The chats stay. The answer names a message key (Screens.F11.errors).

export async function forgetWork(id: string): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  try {
    const done = await forgetWorkstream(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      id
    )
    if (!done) return { ok: false, error: "missing" }
    revalidatePath("/knowledge/work", "page")
    return { ok: true }
  } catch (error) {
    console.error("[workstreams] forget failed", error)
    return { ok: false, error: "generic" }
  }
}
