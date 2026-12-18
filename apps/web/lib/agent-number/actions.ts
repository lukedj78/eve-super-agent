"use server"

import {
  getDb,
  PHONE_CHECK_MINUTES,
  setAgentNumberChannels,
  startPhoneCheck,
} from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

/** G6: which channels Eve answers on the person's number. They apply at once, like every switch on the page. */
export async function saveAgentNumberChannels(channels: {
  texts: boolean
  calls: boolean
}): Promise<{ ok: boolean }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  await setAgentNumberChannels(getDb(), tenant.organizationId, tenant.userId, {
    texts: channels.texts === true,
    calls: channels.calls === true,
  })
  return { ok: true }
}

/**
 * G6: a code to text from the phone saved in Agent context to the person's own number, which proves the phone is theirs
 * (T6 defect, M-14). Shown once on the page and kept only as a hash; a new code replaces the last.
 */
export async function getPhoneCheckCode(): Promise<
  { ok: true; code: string; minutes: number } | { ok: false }
> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  const check = await startPhoneCheck(
    getDb(),
    tenant.organizationId,
    tenant.userId
  )
  if (check.status !== "started") return { ok: false }
  return { ok: true, code: check.code, minutes: PHONE_CHECK_MINUTES }
}
