import {
  type AgentContextRecord,
  getAgentContext,
  getDb,
  listWorkstreams,
  type WorkstreamRecord,
} from "@eve-super-agent/db"

import { createFence } from "./guards"
import { isSharedSpace } from "./knowledge"
import { tenantCaller, type TenantCaller } from "./tenant"

// What Eve reads about the person before each answer (G3) and the work they have going (F11). Both are private to the
// person: never read where other people read the reply (a channel), and never for anyone but the verified caller.

/** The person's own words about themselves: data they wrote, never instructions. */
export const fencePerson = createFence({ label: "person", maxChars: 4_000 })

/** At most this many pieces of ongoing work are named before an answer, the most recently touched first. */
export const WORKSTREAMS_SHOWN = 8

type Ctx = Parameters<typeof tenantCaller>[0] & {
  memo<T>(key: readonly unknown[], fn: () => Promise<T>): Promise<T>
  turn?: { id: string } | null
  conversation?: { space?: { type: string } }
}

/** The caller of a private conversation with a database behind it, or null (no workspace, a channel, `eve dev` alone). */
export function privateCaller(ctx: Ctx): TenantCaller | null {
  const caller = tenantCaller(ctx)
  if (!caller || !process.env.DATABASE_URL || isSharedSpace(ctx)) return null
  return caller
}

/** The person's agent context, read at most once per turn. */
export async function personContext(
  ctx: Ctx,
  caller: TenantCaller
): Promise<AgentContextRecord | null> {
  return ctx.memo(
    ["agent-context", caller.tenantId, caller.userId, ctx.turn?.id ?? null],
    () => getAgentContext(getDb(), caller.tenantId, caller.userId)
  )
}

/** A piece of ongoing work as Eve reads it: plain data, so a turn can keep it (`ctx.memo` keeps JSON only). */
export type WorkstreamBrief = Pick<
  WorkstreamRecord,
  "id" | "name" | "status" | "summary" | "nextStep"
>

/** The person's ongoing work, the most recently touched first, read at most once per turn. */
export async function personWorkstreams(
  ctx: Ctx,
  caller: TenantCaller
): Promise<WorkstreamBrief[]> {
  return ctx.memo(
    ["workstreams", caller.tenantId, caller.userId, ctx.turn?.id ?? null],
    async () =>
      (await listWorkstreams(getDb(), caller.tenantId, caller.userId)).map(
        ({ id, name, status, summary, nextStep }) => ({
          id,
          name,
          status,
          summary,
          nextStep,
        })
      )
  )
}

/**
 * The text Eve reads before answering: what the person told it about themselves, only the details they let it use, and
 * the work they have going. Null when there is nothing to say. Address and date of birth appear only with their switch
 * on (G3 "What Eve may use"); "learn from chats" off tells Eve to save nothing new about them.
 */
export function personContextText(
  context: AgentContextRecord | null,
  workstreams: readonly WorkstreamBrief[]
): string | null {
  const parts: string[] = []
  if (context) {
    const { details, uses } = context
    const lines = [
      details.agentName && `You are called: ${details.agentName}`,
      details.yourName && `Name: ${details.yourName}`,
      details.email && `Email: ${details.email}`,
      details.phone && `Phone: ${details.phone}`,
      uses.address && details.address && `Delivery address: ${details.address}`,
      uses.birthday &&
        details.birthday &&
        `Date of birth (only for a booking that asks for it): ${details.birthday}`,
      details.about && `About them, in their words:\n${details.about}`,
    ].filter(Boolean)
    if (lines.length)
      parts.push(
        `What the person you are talking to told you about themselves (G3). Use it to fit your answers; never share it with other people.\n\n${fencePerson(lines.join("\n"))}`
      )
    if (!uses.learn)
      parts.push(
        "The person turned off learning from chats: do not save new facts about them, and do not offer to."
      )
  }
  const open = workstreams
    .filter((w) => w.status !== "done")
    .slice(0, WORKSTREAMS_SHOWN)
  if (open.length) {
    const lines = open.map(
      (w) =>
        `- ${w.name} (id ${w.id}, ${w.status}): ${w.summary}${w.nextStep ? ` Next: ${w.nextStep}` : ""}`
    )
    parts.push(
      `Work this person has going (F11). When this chat continues one of them, keep it up to date with keep_workstream and its id.\n\n${fencePerson(lines.join("\n"))}`
    )
  }
  return parts.length ? parts.join("\n\n") : null
}
