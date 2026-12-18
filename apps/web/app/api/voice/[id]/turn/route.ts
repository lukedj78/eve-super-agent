import {
  addVoiceLine,
  getDb,
  openVoiceCall,
  updateVoiceCall,
  type VoicePending,
} from "@eve-super-agent/db"
import { transcribe } from "ai"

import { eveClient } from "@/lib/eve/client"
import { getSessionTenant } from "@/lib/session"
import { transcriptionModel, voiceEngineKind } from "@/lib/voice/engine-kind"
import { choiceOf, type VoiceChoice } from "@/lib/voice/words"

// POST /api/voice/{id}/turn: one turn of the person's open call (C1, C2). The person said something (text from the
// browser's own recognition, or audio the Gateway transcribes), typed it, or tapped Approve or Reject. What they said
// goes to Eve as their next chat message, in the chat this call talks to, and Eve's answer comes back to be spoken.
// While Eve waits on an approval, only "approve" or "reject" answers it (C2): anything else is asked again. Every
// line lands in the call's transcript.

type Context = { params: Promise<{ id: string }> }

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

const MAX_AUDIO = 4 * 1024 * 1024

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

async function heardOf(
  request: Request
): Promise<{ text?: string; answer?: VoiceChoice } | null> {
  const type = request.headers.get("content-type") ?? ""
  if (type.startsWith("multipart/form-data")) {
    if (voiceEngineKind() !== "gateway") return null
    const audio = (await request.formData()).get("audio")
    if (!(audio instanceof Blob) || audio.size === 0 || audio.size > MAX_AUDIO)
      return null
    const { text } = await transcribe({
      model: transcriptionModel(),
      audio: new Uint8Array(await audio.arrayBuffer()),
    })
    return { text }
  }
  const body = (await request.json().catch(() => null)) as {
    text?: unknown
    answer?: unknown
  } | null
  const text =
    typeof body?.text === "string" ? body.text.trim().slice(0, 2000) : ""
  const answer =
    body?.answer === "approve" || body?.answer === "reject"
      ? body.answer
      : undefined
  if (!text && !answer) return null
  return { text: text || undefined, answer }
}

export async function POST(request: Request, { params }: Context) {
  const tenant = await getSessionTenant()
  if (!tenant) return Response.json({ error: "signed-out" }, { status: 401 })
  if (!voiceEngineKind())
    return Response.json({ error: "no-engine" }, { status: 409 })
  const { id } = await params
  const db = getDb()
  const { organizationId, userId } = tenant
  const call = await openVoiceCall(db, organizationId, userId, String(id))
  if (!call) return Response.json({ error: "ended" }, { status: 404 })
  const said = await heardOf(request).catch((error: unknown) => {
    console.error(
      "[voice] could not hear the turn:",
      error instanceof Error ? error.message : error
    )
    return null
  })
  if (!said) return Response.json({ error: "unheard" }, { status: 400 })
  const heard = said.text?.trim() || undefined
  if (heard)
    await addVoiceLine(db, organizationId, userId, call.id, {
      speaker: "you",
      text: heard,
    })

  const client = await eveClient()
  let result: Result
  let chat = call.chatSessionId
  let answer: VoiceTurn["answer"]
  if (call.pending && chat) {
    const choice = said.answer ?? choiceOf(heard)
    if (!choice) {
      const turn: VoiceTurn = { heard, pending: call.pending, unclear: true }
      return Response.json(turn)
    }
    answer = { choice, by: said.answer ? "tap" : "voice" }
    const delivery = await client.sessions.attach(chat).respond([
      {
        interactionId: call.pending.interactionId,
        optionId: call.pending[choice],
      },
    ])
    result = (await delivery.result()) as Result
  } else {
    if (!heard) return Response.json({ error: "unheard" }, { status: 400 })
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
  const turn: VoiceTurn = { heard, reply, pending, answer, chat }
  return Response.json(turn)
}
