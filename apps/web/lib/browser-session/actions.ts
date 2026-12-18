"use server"

import {
  answerBrowserPrompt,
  createHandoff,
  getDb,
  moveHandoff,
  sendBrowserMessage,
  setBrowserDevice,
  stopBrowserSession,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"

// What the person does in a browser session (D1, D3) and a handoff (D2), in the workspace the session is active in.
// Each answers ok, or false when the session or link is not theirs or the step no longer applies.

type Done = { ok: boolean }

async function person() {
  const tenant = await getSessionTenant()
  return tenant
    ? { organizationId: tenant.organizationId, userId: tenant.userId }
    : null
}

const after = (ok: boolean, id: string): Done => {
  if (ok) revalidatePath(`/browser/${id}`, "page")
  return { ok }
}

export async function sendMessage(id: string, text: string): Promise<Done> {
  const me = await person()
  if (!me) return { ok: false }
  return after(
    await sendBrowserMessage(
      getDb(),
      me.organizationId,
      me.userId,
      String(id),
      String(text)
    ),
    String(id)
  )
}

export async function stopEve(id: string): Promise<Done> {
  const me = await person()
  if (!me) return { ok: false }
  return after(
    await stopBrowserSession(getDb(), me.organizationId, me.userId, String(id)),
    String(id)
  )
}

export async function chooseDevice(id: string, device: string): Promise<Done> {
  const me = await person()
  if (!me) return { ok: false }
  return after(
    await setBrowserDevice(
      getDb(),
      me.organizationId,
      me.userId,
      String(id),
      device
    ),
    String(id)
  )
}

export async function answerEve(id: string, answer: string): Promise<Done> {
  const me = await person()
  if (!me) return { ok: false }
  return after(
    await answerBrowserPrompt(
      getDb(),
      me.organizationId,
      me.userId,
      String(id),
      String(answer ?? "")
    ),
    String(id)
  )
}

/**
 * The person asks for the screen: a handoff link of their own; its token, to open it. The words come from the page, in
 * the person's language: an action has no locale of its own (next-intl reads it from the route).
 */
export async function takeOver(
  id: string,
  words: { need: string; steps: string[] }
): Promise<{ ok: true; token: string } | { ok: false }> {
  const me = await person()
  if (!me) return { ok: false }
  const link = await createHandoff(
    getDb(),
    me.organizationId,
    me.userId,
    String(id),
    {
      need: String(words?.need ?? ""),
      steps: Array.isArray(words?.steps) ? words.steps.map(String) : [],
    }
  )
  return link ? { ok: true, token: link.token } : { ok: false }
}

export async function moveScreen(
  token: string,
  to: "in-control" | "handed-back"
): Promise<Done> {
  const me = await person()
  if (!me || (to !== "in-control" && to !== "handed-back")) return { ok: false }
  const ok = await moveHandoff(
    getDb(),
    me.organizationId,
    me.userId,
    String(token),
    to
  )
  if (ok) revalidatePath(`/handoff/${token}`, "page")
  return { ok }
}
