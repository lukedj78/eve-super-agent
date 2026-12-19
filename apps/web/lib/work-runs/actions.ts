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
import { askAgent } from "@/lib/agent-ping"
import { getSessionTenant } from "@/lib/session"

// What the person who started a coding task, or an admin, does with it (E4): stop it, run it again, mark its pull
// request ready. Each answers false when the task is not theirs to change or has moved on. The agent carries the change
// to the sandbox and to GitHub: the page asks it at once with the task's id (it reads the rest from the database), and
// its schedule starts a restart the ask missed.

type Change = typeof stopCodeRun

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
    after(() => askAgent(`code-work/${encodeURIComponent(String(id))}`))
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
