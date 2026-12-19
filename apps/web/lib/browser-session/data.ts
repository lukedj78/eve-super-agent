import "server-only"

import { getBrowserSession, getDb, getHandoff } from "@eve-super-agent/db"
import { getFormatter } from "next-intl/server"

import type {
  BrowserSession,
  BrowserTurn,
} from "@/components/screens/browser/d1-browser-session"
import type {
  Handoff,
  HandoffStage,
} from "@/components/screens/browser/d2-handoff"
import type { InteractionPrompt } from "@/components/screens/browser/d3-interaction-prompt"
import { getSessionTenant } from "@/lib/session"

// Browser sessions (D1) and handoffs (D2) as their pages show them, for the person they belong to only.

/** Where a screenshot's picture is served, for its person only. */
const shotSrc = (id: string) => `/api/browser/shots/${encodeURIComponent(id)}`

export type BrowserPage = {
  id: string
  session: BrowserSession
  devicePreference: "auto" | "browser" | "desktop"
  prompt?: InteractionPrompt
  /** The answer to the prompt: its text, or "" when skipped. */
  answer?: string
}

/** D1 for the session's person; null for anyone else or an unknown id. */
export async function getBrowserPage(id: string): Promise<BrowserPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const [row, format] = await Promise.all([
    getBrowserSession(getDb(), tenant.organizationId, tenant.userId, id),
    getFormatter(),
  ])
  if (!row) return null
  const time = (date: Date) =>
    format.dateTime(date, { hour: "2-digit", minute: "2-digit" })
  return {
    id: row.id,
    devicePreference: row.devicePreference,
    session: {
      title: row.title,
      device: row.device,
      status: row.status,
      location: row.location ?? undefined,
      ...(row.liveUrl ? { live: row.liveUrl } : {}),
      turns: row.turns.map((turn, index): BrowserTurn =>
        turn.role === "user"
          ? { id: `t${index}`, role: "user", text: turn.text }
          : {
              id: `t${index}`,
              role: "eve",
              text: turn.text,
              steps: turn.steps?.map((step, n) => ({
                id: `t${index}s${n}`,
                ...step,
              })),
            }
      ),
      shots: row.shots.map((shot) => ({
        id: shot.id,
        time: time(shot.takenAt),
        label: shot.label,
        ...(shot.image ? { src: shotSrc(shot.id) } : {}),
      })),
    },
    prompt: row.prompt ?? undefined,
    answer: row.answer ?? undefined,
  }
}

export type HandoffPage = {
  sessionId: string
  handoff: Handoff
  stage: HandoffStage
  expired: boolean
}

/** D2 for the link's person; null when the link is unknown or someone else's. */
export async function getHandoffPage(
  token: string
): Promise<HandoffPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const row = await getHandoff(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    token
  )
  if (!row) return null
  // Without a live view the screen shows the last screenshot the browser kept.
  const session = row.liveUrl
    ? null
    : await getBrowserSession(
        getDb(),
        tenant.organizationId,
        tenant.userId,
        row.sessionId
      )
  const last = session?.shots.filter((shot) => shot.image).at(-1)
  return {
    sessionId: row.sessionId,
    stage: row.stage,
    expired: row.expired,
    handoff: {
      task: row.title,
      need: row.need,
      device: row.device,
      location: row.location ?? "",
      steps: row.steps,
      ...(row.liveUrl ? { live: row.liveUrl } : {}),
      ...(last ? { shot: shotSrc(last.id) } : {}),
    },
  }
}
