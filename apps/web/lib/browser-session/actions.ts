"use server"

import {
  answerBrowserPrompt,
  createHandoff,
  getBrowserSession,
  getDb,
  getHandoff,
  moveHandoff,
  sendBrowserMessage,
  setBrowserDevice,
  stopBrowserSession,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"

import { tellEve } from "./tell-eve"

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

/** The person writes to Eve: the turn is kept on the page and, for a task from a chat, sent to that chat. */
export async function sendMessage(id: string, text: string): Promise<Done> {
  const me = await person()
  if (!me) return { ok: false }
  const sent = await sendBrowserMessage(
    getDb(),
    me.organizationId,
    me.userId,
    String(id),
    String(text)
  )
  if (sent) {
    const row = await getBrowserSession(
      getDb(),
      me.organizationId,
      me.userId,
      String(id)
    )
    if (row?.chatSessionId)
      await tellEve(row.chatSessionId, String(text).trim())
  }
  return after(sent, String(id))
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

/**
 * Take over, or hand back. Handing back a task from a chat tells Eve in that chat, with the page's words (`say`, in
 * the person's language), so it looks at the page again and goes on.
 */
export async function moveScreen(
  token: string,
  to: "in-control" | "handed-back",
  say?: string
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
  if (ok && to === "handed-back" && typeof say === "string" && say.trim()) {
    const handoff = await getHandoff(
      getDb(),
      me.organizationId,
      me.userId,
      String(token)
    )
    if (handoff?.chatSessionId)
      await tellEve(handoff.chatSessionId, say.trim().slice(0, 500))
  }
  return { ok }
}
