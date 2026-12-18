import "server-only"

import { ticketTargetFor, type TicketSystemKind } from "@eve-super-agent/db"

import { isPublicUrl } from "@/lib/knowledge/fetch-link"

// The connection test of the ticket system (K3). Eve's own queue always works. A support inbox is checked for its
// shape only: sending a test email would go through a paid mail service, so it waits for the mail connection (the
// agent's part). A help desk gets one https POST with a test event, to a public address only, no redirects, within a
// few seconds: the answer must be a 2xx.

const TIMEOUT_MS = 5_000

export async function testTicketSystem(
  system: TicketSystemKind,
  target: string
): Promise<boolean> {
  const value = ticketTargetFor(system, target)
  if (value === null) return false
  if (system !== "webhook") return true
  const url = new URL(value)
  if (!(await isPublicUrl(url))) return false
  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "support.ticket.test",
        sentAt: new Date().toISOString(),
      }),
    })
    await response.body?.cancel()
    return response.status >= 200 && response.status < 300
  } catch {
    return false
  }
}
