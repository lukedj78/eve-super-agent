"use server"

import {
  answerFactoryRun,
  FactoryInputError,
  getDb,
  onboardRepo,
  replyInFactoryThread,
  restartFactoryStation,
  stopFactoryRun,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"
import { after } from "next/server"

import { isManager } from "@/lib/admin/audit"
import { askAgent } from "@/lib/agent-ping"
import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The software factory's writes (E15, E16, E5), in the workspace the session is active in. The answer names a message
// key (errors under each screen's words), never a technical message. These record what the person asked for, then ask
// the agent to carry it: set the repo up, send the reply on to GitHub or Slack, take the run up again.

/** Asks Eve to onboard a repo: for the workspace's admins. */
export async function onboardFactoryRepo(repo: string): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  if (!isManager(tenant)) return { ok: false, error: "admins" }
  try {
    await onboardRepo(
      getDb(),
      tenant.organizationId,
      String(repo ?? ""),
      new Date(),
      tenant.userId
    )
  } catch (error) {
    if (error instanceof FactoryInputError)
      return { ok: false, error: error.code }
    console.error("[factory] onboard failed", error)
    return { ok: false, error: "generic" }
  }
  revalidatePath("/factory", "page")
  after(() => askAgent("factory-work/setups"))
  return { ok: true }
}

/** A person's reply in a thread of the board. */
export async function replyInThread(
  id: string,
  text: string
): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  try {
    const ok = await replyInFactoryThread(
      getDb(),
      tenant.organizationId,
      { userId: tenant.userId, name: tenant.name },
      String(id),
      String(text ?? "")
    )
    if (!ok) return { ok: false, error: "gone" }
  } catch (error) {
    if (error instanceof FactoryInputError)
      return { ok: false, error: error.code }
    console.error("[factory] reply failed", error)
    return { ok: false, error: "generic" }
  }
  revalidatePath("/board", "page")
  after(() =>
    askAgent(`factory-work/threads/${encodeURIComponent(String(id))}`)
  )
  return { ok: true }
}

async function onRun(
  id: string,
  change: (organizationId: string, userId: string) => Promise<boolean>,
  resumes = true
): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  try {
    const ok = await change(tenant.organizationId, tenant.userId)
    if (!ok) return { ok: false, error: "moved" }
  } catch (error) {
    if (error instanceof FactoryInputError)
      return { ok: false, error: error.code }
    console.error("[factory] run change failed", error)
    return { ok: false, error: "generic" }
  }
  revalidatePath(`/factory/${id}`, "page")
  if (resumes)
    after(() => askAgent(`factory-work/runs/${encodeURIComponent(id)}`))
  return { ok: true }
}

/** Stops a run that is running or waits for an answer. */
export async function stopRunOfFactory(id: string): Promise<ActionResult> {
  return onRun(
    String(id),
    (org) => stopFactoryRun(getDb(), org, String(id)),
    false
  )
}

/** Answers the question a station asked: the run goes on. */
export async function answerStation(
  id: string,
  answer: string
): Promise<ActionResult> {
  return onRun(String(id), (org, userId) =>
    answerFactoryRun(getDb(), org, userId, String(id), String(answer ?? ""))
  )
}

/** Runs the station that failed again. */
export async function restartStation(id: string): Promise<ActionResult> {
  return onRun(String(id), (org) =>
    restartFactoryStation(getDb(), org, String(id))
  )
}
