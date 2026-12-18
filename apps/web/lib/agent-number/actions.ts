"use server"

import { getDb, setAgentNumberChannels } from "@eve-super-agent/db"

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
