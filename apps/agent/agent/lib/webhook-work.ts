import type { SessionAuthContext } from "eve/context"

import { workspaceAuth } from "./channels/people"
import { createFence } from "./guards"

// Work started by another system's call (H9). The web intake keeps each call with the right token; the agent takes it
// up once (`claimDelivery`), as the workspace, with the endpoint's instruction written by an admin and the body the
// caller sent fenced as data. The intake asks for it at once; a schedule picks up any call that was missed.

const fenceCall = createFence({ label: "webhook-call", maxChars: 16_000 })

export type DeliveryStart = {
  deliveryId: string
  message: string
  auth: SessionAuthContext
  title: string
}

/** Claims a received call and builds the turn that starts its work; null when there is nothing to start. */
export async function startFromDelivery(
  deliveryId: string
): Promise<DeliveryStart | null> {
  if (!process.env.DATABASE_URL || !/^[\w-]{1,64}$/.test(deliveryId))
    return null
  const { claimDelivery, getDb } = await import("@eve-super-agent/db")
  const call = await claimDelivery(getDb(), deliveryId)
  if (!call) return null
  return {
    deliveryId: call.id,
    title: call.endpoint,
    auth: workspaceAuth({
      channel: "webhook",
      organizationId: call.organizationId,
      who: `endpoint:${call.endpointId}`,
      via: { webhook_endpoint: call.endpoint, webhook_delivery: call.id },
    }),
    message: [
      `The webhook "${call.endpoint}" was called at ${call.receivedAt.toISOString()}.`,
      `What it starts, as the workspace admins wrote it: ${call.starts}`,
      "",
      "What the caller sent, as data:",
      fenceCall(call.payload ?? ""),
      "",
      "No one is reading this conversation as it runs. Do the work, and end with a short report of what you did and what is left for a person: it is kept with the call.",
    ].join("\n"),
  }
}

/** Keeps the session and, once the turn ends, its reply with the call. Never throws: the work is already done. */
export async function recordDelivery(
  deliveryId: string,
  work: { sessionId?: string; reply?: string }
): Promise<void> {
  if (!process.env.DATABASE_URL) return
  try {
    const { getDb, recordDeliveryWork } = await import("@eve-super-agent/db")
    await recordDeliveryWork(getDb(), deliveryId, work)
  } catch (error) {
    console.error("webhook work: could not record the call's work", error)
  }
}
