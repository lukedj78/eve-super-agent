import { after } from "next/server"

import { getDb, receiveWebhook, WEBHOOK_BODY_MAX } from "@eve-super-agent/db"

// POST /api/hooks/{id}: another system calls this to start Eve's work in a workspace (H9). The token goes in the
// Authorization header as a bearer token, or in X-Eve-Token. Every call to an endpoint that exists is recorded: refused
// for a wrong token, ignored while the endpoint is paused, received otherwise, with its body kept for the agent. The
// answer never says which workspace the endpoint belongs to, or why a token was refused. Once the answer is sent, a
// received call is handed to the agent, which starts its work; the agent's sweep starts any call this hand-over missed.

type Context = { params: Promise<{ id: string }> }

const answer = (status: number, result?: string) =>
  Response.json(result ? { result } : { error: "not_found" }, {
    status,
    headers: { "cache-control": "no-store" },
  })

function tokenOf(request: Request): string {
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(\S+)$/i)
  return bearer?.[1] ?? request.headers.get("x-eve-token")?.trim() ?? ""
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params
  if (!/^[\w-]{1,64}$/.test(id)) return answer(404)
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > WEBHOOK_BODY_MAX)
    return Response.json({ error: "too_large" }, { status: 413 })
  const text = await request.text()
  const size = Buffer.byteLength(text)
  if (size > WEBHOOK_BODY_MAX)
    return Response.json({ error: "too_large" }, { status: 413 })
  let payload: unknown = null
  if (text.trim())
    try {
      payload = JSON.parse(text)
    } catch {
      payload = { text }
    }
  const result = await receiveWebhook(getDb(), id, tokenOf(request), {
    payload,
    size,
  })
  if ("deliveryId" in result) {
    const start = new URL(
      `/eve/v1/webhook-work/${encodeURIComponent(result.deliveryId)}`,
      request.url
    )
    after(() =>
      fetch(start, {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }).catch(() => undefined)
    )
  }
  return "result" in result
    ? answer(result.status, result.result)
    : answer(result.status)
}
