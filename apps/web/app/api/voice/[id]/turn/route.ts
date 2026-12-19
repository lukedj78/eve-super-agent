import { getDb, openVoiceCall } from "@eve-super-agent/db"
import { transcribe } from "ai"

import { eveClient } from "@/lib/eve/client"
import { getSessionTenant } from "@/lib/session"
import { transcriptionModel, voiceEngineKind } from "@/lib/voice/engine-kind"
import { takeVoiceTurn, type VoiceSaid } from "@/lib/voice/turn"

// POST /api/voice/{id}/turn: one turn of the person's open call (C1, C2). The person said something (text from the
// browser's own recognition, or audio the Gateway transcribes), typed it, or tapped Approve or Reject. Hearing it is
// this route's part; the turn itself (Eve's answer, the approval, the transcript) is lib/voice/turn.ts.

type Context = { params: Promise<{ id: string }> }

const MAX_AUDIO = 4 * 1024 * 1024

async function heardOf(request: Request): Promise<VoiceSaid | null> {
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
  // An ended call is turned away before anything is heard, so no audio is transcribed for it.
  if (!(await openVoiceCall(getDb(), tenant.organizationId, tenant.userId, String(id))))
    return Response.json({ error: "ended" }, { status: 404 })
  const said = await heardOf(request).catch((error: unknown) => {
    console.error(
      "[voice] could not hear the turn:",
      error instanceof Error ? error.message : error
    )
    return null
  })
  if (!said) return Response.json({ error: "unheard" }, { status: 400 })
  const turn = await takeVoiceTurn(
    getDb(),
    tenant,
    String(id),
    said,
    await eveClient()
  )
  if ("error" in turn)
    return Response.json(turn, { status: turn.error === "ended" ? 404 : 400 })
  return Response.json(turn)
}
