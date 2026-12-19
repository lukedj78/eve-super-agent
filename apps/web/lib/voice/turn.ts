import {
  addVoiceLine,
  type Db,
  openVoiceCall,
  updateVoiceCall,
  type VoicePending,
} from "@eve-super-agent/db"
import type { Client } from "eve/client"

import { choiceOf, type VoiceChoice } from "./words"

// One turn of a person's open call (C1, C2), without the request around it: the route hears the turn, and the
// combinations eval (C-1) runs this same code against the real agent. What the person said goes to Eve as their next
// message in the chat this call talks to, as them, so the call and the web chat share one memory and one history.
// While Eve waits on an approval, only "approve" or "reject" answers it (C2): anything else is asked again. Every line
// lands in the call's transcript. Kept free of Next, so the agent's tests can import it.

export type VoiceTurn = {
  /** What the person said or typed, as Eve heard it. */
  heard?: string
  /** Eve's answer, to show and to speak. */
  reply?: string
  /** The approval Eve waits on after this turn, if any. */
  pending: VoicePending | null
  /** How the approval that was waiting got its answer. */
  answer?: { choice: VoiceChoice; by: "voice" | "tap" }
  /** True when an approval waits and what was said is neither word. */
  unclear?: boolean
  /** The chat this call talks to. */
  chat?: string
}

/** What the person said (or typed), or the option they tapped. */
export type VoiceSaid = { text?: string; answer?: VoiceChoice }

export type VoiceTurnError = { error: "ended" | "unheard" }

type Result = {
  reply?: string
  interactions: readonly {
    interactionId: string
    status: string
    request: {
      kind: string
      title?: string
      prompt: string
      options?: readonly { id: string; label: string; style?: string }[]
    }
  }[]
}

/** The approval a turn ended on, with the ids of its two options. */
function pendingOf(result: Result): VoicePending | null {
  const open = result.interactions.find(
    (item) => item.status === "open" && item.request.kind === "approval"
  )
  const options = open?.request.options ?? []
  const approve =
    options.find((option) => option.style === "primary") ?? options[0]
  const reject =
    options.find((option) => option.style === "danger") ??
    options.find((option) => option !== approve)
  if (!open || !approve || !reject) return null
  return {
    interactionId: open.interactionId,
    title: open.request.title ?? "",
    detail: open.request.prompt,
    approve: approve.id,
    reject: reject.id,
  }
}

/**
 * Takes one turn of the person's call. `client` reaches the agent as that person (their own cookie), and the call is
 * looked up for them in their workspace, so a call id alone reaches nothing.
 */
export async function takeVoiceTurn(
  db: Db,
  tenant: { organizationId: string; userId: string },
  callId: string,
  said: VoiceSaid,
  client: Client
): Promise<VoiceTurn | VoiceTurnError> {
  const { organizationId, userId } = tenant
  const call = await openVoiceCall(db, organizationId, userId, callId)
  if (!call) return { error: "ended" }
  const heard = said.text?.trim() || undefined
  if (!heard && !said.answer) return { error: "unheard" }
  if (heard)
    await addVoiceLine(db, organizationId, userId, call.id, {
      speaker: "you",
      text: heard,
    })

  let result: Result
  let chat = call.chatSessionId
  let answer: VoiceTurn["answer"]
  if (call.pending && chat) {
    const choice = said.answer ?? choiceOf(heard)
    if (!choice) return { heard, pending: call.pending, unclear: true }
    answer = { choice, by: said.answer ? "tap" : "voice" }
    const delivery = await client.sessions.attach(chat).respond([
      {
        interactionId: call.pending.interactionId,
        optionId: call.pending[choice],
      },
    ])
    result = (await delivery.result()) as Result
  } else {
    if (!heard) return { error: "unheard" }
    if (chat) {
      const delivery = await client.sessions.attach(chat).send(heard)
      result = (await delivery.result()) as Result
    } else {
      const created = await client.sessions.create({ message: heard })
      chat = created.session.id
      result = (await created.delivery.result()) as Result
    }
  }
  const pending = pendingOf(result)
  await updateVoiceCall(db, organizationId, userId, call.id, {
    chatSessionId: chat,
    pending,
  })
  const reply = result.reply?.trim() || undefined
  if (reply)
    await addVoiceLine(db, organizationId, userId, call.id, {
      speaker: "eve",
      text: reply,
    })
  return { heard, reply, pending, answer, chat }
}
