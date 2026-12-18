"use server"

import { createHandoff, getDb, getRun, stopRun } from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"

// What the person who asked for a run does with it (E13): stop it, or sign in where it waits. Both answer false when the
// run is not theirs or has moved on.

/** Stops a run that is running or waiting on the person. */
export async function stopAgentRun(id: string): Promise<{ ok: boolean }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  const ok = await stopRun(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    String(id)
  )
  if (ok) {
    revalidatePath(`/runs/${id}`, "page")
    revalidatePath("/runs", "page")
  }
  return { ok }
}

/**
 * Hands the sign-in a run waits on to the person who asked: a handoff of the browser session it runs in (D2), whose
 * link the page opens. The words come from the page, in the person's language (an action has no locale of its own).
 * False when the run is not theirs, does not wait, or runs in no browser session of the web.
 */
export async function signInForRun(
  id: string,
  words: { need: string; steps: string[] }
): Promise<{ ok: true; token: string } | { ok: false }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  const db = getDb()
  const run = await getRun(
    db,
    {
      organizationId: tenant.organizationId,
      userId: tenant.userId,
      manager: false,
    },
    String(id)
  )
  if (!run || run.outcome !== "needs-you" || !run.sessionId)
    return { ok: false }
  const link = await createHandoff(
    db,
    tenant.organizationId,
    tenant.userId,
    run.sessionId,
    {
      need: String(words?.need ?? ""),
      steps: Array.isArray(words?.steps) ? words.steps.map(String) : [],
    }
  )
  return link ? { ok: true, token: link.token } : { ok: false }
}
