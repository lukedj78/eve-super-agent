"use server"

import {
  getDb,
  markCodeRunReady,
  restartCodeRun,
  stopCodeRun,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"
import { after } from "next/server"

import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// What the person who started a coding task, or an admin, does with it (E4): stop it, run it again, mark its pull
// request ready. Each answers false when the task is not theirs to change or has moved on. The agent carries the change
// to the sandbox and to GitHub: the page asks it at once with the task's id (it reads the rest from the database), and
// its schedule starts a restart the ask missed.

type Change = typeof stopCodeRun

/** The app's own address, from the configuration only, where the agent's routes answer too. */
const appOrigin = () =>
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : `http://localhost:${process.env.PORT ?? 3000}`)

async function askAgent(id: string) {
  await fetch(
    new URL(`/eve/v1/code-work/${encodeURIComponent(id)}`, appOrigin()),
    { method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000) }
  ).catch(() => undefined)
}

async function change(id: string, apply: Change): Promise<{ ok: boolean }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  const ok = await apply(
    getDb(),
    tenant.organizationId,
    { userId: tenant.userId, manager: isManager(tenant) },
    String(id)
  )
  if (ok) {
    revalidatePath(`/code/${id}`, "page")
    after(() => askAgent(String(id)))
  }
  return { ok }
}

export async function stopCodeTask(id: string) {
  return change(id, stopCodeRun)
}

export async function restartCodeTask(id: string) {
  return change(id, restartCodeRun)
}

export async function markCodeTaskReady(id: string) {
  return change(id, markCodeRunReady)
}
