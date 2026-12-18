import { randomBytes } from "node:crypto"

import type { Db } from "@eve-super-agent/db"
import type { RenderedEmail } from "@eve-super-agent/email"

// The Monday email (I3). Every member of every workspace gets the week in figures and what waits on them, numbered;
// the reply address carries the email's own id (eve+<id>@…), so a reply acts on the list that person read, and only
// when it comes from their own address. Nothing goes out until the deployment has Eve's address (EVE_AGENT_EMAIL).

const DAY = 86_400_000

/** Eve's address with the email's id after a plus: eve+d_abc@mail.example. */
export function replyAddress(agentEmail: string, digestId: string): string {
  const at = agentEmail.lastIndexOf("@")
  return `${agentEmail.slice(0, at)}+${digestId}${agentEmail.slice(at)}`
}

/** The email id in an address Eve received on, or null: the part after the plus, when it is one of ours. */
export function digestIdOf(address: string): string | null {
  const bare = /<([^>]+)>/.exec(address)?.[1] ?? address
  return /\+(d_[A-Za-z0-9_-]{16,64})@/.exec(bare.trim())?.[1] ?? null
}

/**
 * Sends each member their Monday email and keeps which request each number stood for. Returns how many went out. One
 * person's failure is logged and does not stop the rest.
 */
export async function sendWeeklyDigests(input: {
  db: Db
  send: (email: RenderedEmail) => Promise<void>
  agentEmail: string
  appUrl: string
  now?: Date
}): Promise<number> {
  const db = await import("@eve-super-agent/db")
  const { renderWeeklyDigestEmail } = await import("@eve-super-agent/email")
  const since = new Date((input.now ?? new Date()).getTime() - 7 * DAY)
  let sent = 0
  for (const person of await db.listDigestRecipients(input.db)) {
    try {
      const [figures, waiting] = await Promise.all([
        db.weekFigures(input.db, person.organizationId, person.userId, since),
        db.listWaitingRequests(input.db, person.organizationId, person.userId),
      ])
      const id = `d_${randomBytes(18).toString("base64url")}`
      const email = await renderWeeklyDigestEmail(
        "en",
        { email: person.email, name: person.name || null },
        {
          workspace: person.workspace,
          url: `${input.appUrl}/en/chat`,
          figures: {
            done: figures.tasksDone,
            conversations: figures.conversations,
          },
          waiting: waiting.map(({ title, detail }) => ({ title, detail })),
        }
      )
      await db.saveEmailDigest(input.db, {
        id,
        organizationId: person.organizationId,
        userId: person.userId,
        items: waiting.map((item, i) => ({
          n: i + 1,
          interactionId: item.interactionId,
          sessionId: item.sessionId,
          title: item.title,
          detail: item.detail,
        })),
      })
      await input.send({
        ...email,
        replyTo: replyAddress(input.agentEmail, id),
      })
      sent += 1
    } catch (error) {
      console.error("[digest] could not send a weekly email", error)
    }
  }
  return sent
}

export type DigestCommand = { n: number; answer: "approve" | "deny" }

const VERBS: Record<string, DigestCommand["answer"]> = {
  approve: "approve",
  approved: "approve",
  yes: "approve",
  ok: "approve",
  approva: "approve",
  approvo: "approve",
  si: "approve",
  sì: "approve",
  deny: "deny",
  decline: "deny",
  reject: "deny",
  no: "deny",
  rifiuta: "deny",
  rifiuto: "deny",
}

/**
 * What a reply asks, from the part the person wrote: everything above the quoted email ("On … wrote:", "Il giorno …
 * ha scritto:", or the first quoted line). "approve 1", "approve 1 and decline 2", "approva 1, rifiuta 3". Each number
 * once, the first verb for it wins. Also the language the person wrote in, for Eve's answer.
 */
export function readReply(text: string): {
  commands: DigestCommand[]
  locale: "en" | "it"
} {
  const lines: string[] = []
  for (const line of text.split(/\r?\n/)) {
    if (
      /^\s*>/.test(line) ||
      /^\s*On .+ wrote:\s*$/i.test(line) ||
      /^\s*Il giorno .+ ha scritto:\s*$/i.test(line) ||
      /^-{2,}\s*Original Message/i.test(line)
    )
      break
    lines.push(line)
  }
  const own = lines.join("\n").slice(0, 2000)
  const commands: DigestCommand[] = []
  let italian = false
  for (const match of own.matchAll(
    /(?<![\p{L}])(approved|approve|approva|approvo|yes|ok|sì|si|deny|decline|reject|rifiuta|rifiuto|no)\s*(?:#|n\.?\s*|item\s+|punto\s+)?(\d{1,2})(?!\d)/giu
  )) {
    const verb = match[1]!.toLowerCase()
    const n = Number(match[2])
    if (/^(approva|approvo|sì|si|rifiuta|rifiuto)$/.test(verb)) italian = true
    if (!commands.some((command) => command.n === n))
      commands.push({ n, answer: VERBS[verb]! })
  }
  return { commands, locale: italian ? "it" : "en" }
}
