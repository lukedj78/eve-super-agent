import { createHmac, timingSafeEqual } from "node:crypto"

import { parseAnswers } from "eve/client"
import { defineChannel, POST } from "eve/channels"
import type { Session } from "eve/sessions"

import { digestIdOf, readReply } from "../lib/channels/digest"
import { personAuth } from "../lib/channels/people"

// Replies to the Monday email (I3). Resend receives mail for Eve's address and calls this route; the reply address of
// each Monday email carries that email's id (eve+<id>@…). Eve acts only when the reply comes from the address the
// email went to and passes the sender checks (DMARC), and then as that member: "approve 1" answers the request that
// was number 1 in the email they read, exactly as Approve on the web would. Eve answers in the same thread with what
// happened and what still waits. Anything else gets nothing: a stranger learns nothing from writing to Eve. Nothing
// here runs until the deployment has the keys (RESEND_API_KEY, RESEND_WEBHOOK_SECRET, EVE_AGENT_EMAIL).

const TOLERANCE_SECONDS = 5 * 60

/** Resend signs its webhooks the Svix way: HMAC-SHA256 over "id.timestamp.body" with the secret after "whsec_". */
function signedByResend(request: Request, body: string): boolean {
  const secret = process.env.RESEND_WEBHOOK_SECRET ?? ""
  const id = request.headers.get("svix-id") ?? ""
  const timestamp = request.headers.get("svix-timestamp") ?? ""
  const signatures = request.headers.get("svix-signature") ?? ""
  const age = Math.abs(Date.now() / 1000 - Number(timestamp))
  if (!secret || !id || !(age <= TOLERANCE_SECONDS)) return false
  const expected = createHmac(
    "sha256",
    Buffer.from(secret.replace(/^whsec_/, ""), "base64")
  )
    .update(`${id}.${timestamp}.${body}`)
    .digest()
  return signatures.split(" ").some((entry) => {
    const [version, value] = entry.split(",")
    if (version !== "v1" || !value) return false
    const given = Buffer.from(value, "base64")
    return given.length === expected.length && timingSafeEqual(given, expected)
  })
}

type Received = {
  from?: string
  to?: string[]
  subject?: string
  text?: string | null
  html?: string | null
  message_id?: string
  authentication?: { dmarc?: string } | null
}

const resendBase = () =>
  (process.env.RESEND_API_BASE_URL || "https://api.resend.com").replace(
    /\/+$/,
    ""
  )

/** The received email itself: a webhook carries only who and when, never the body. */
async function receivedEmail(emailId: string): Promise<Received | null> {
  const response = await fetch(
    `${resendBase()}/emails/receiving/${encodeURIComponent(emailId)}`,
    {
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY ?? ""}` },
    }
  )
  return response.ok ? ((await response.json()) as Received) : null
}

const bareAddress = (value: string | undefined) =>
  (/<([^>]+)>/.exec(value ?? "")?.[1] ?? value ?? "").trim().toLowerCase()

const plainText = (html: string) =>
  html
    .replace(/<blockquote[\s\S]*$/i, "")
    .replace(/<br\s*\/?>|<\/(p|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")

async function answerReply(
  emailId: string,
  attachSession: (sessionId: string) => Pick<Session, "respond">
) {
  const email = await receivedEmail(emailId)
  if (!email) return
  const digestId = (email.to ?? []).map(digestIdOf).find(Boolean)
  if (!digestId) return
  const db = await import("@eve-super-agent/db")
  const digest = await db.getEmailDigest(db.getDb(), digestId)
  // Only the person it went to, from their own address, with a sender the receiving side could verify.
  if (
    !digest ||
    bareAddress(email.from) !== digest.email.toLowerCase() ||
    email.authentication?.dmarc !== "pass"
  )
    return
  const { digestWords, renderDigestAnswer } =
    await import("@eve-super-agent/email")
  const { commands, locale } = readReply(
    email.text ?? plainText(email.html ?? "")
  )
  const t = digestWords(locale)
  const auth = personAuth("email", digest.organizationId, digest, {
    email_digest: digestId,
  })
  const open = await db.openWaitingIds(
    db.getDb(),
    digest.items.map((item) => item.interactionId)
  )
  const lines: string[] = []
  for (const command of commands) {
    const item = digest.items.find((entry) => entry.n === command.n)
    if (!item) {
      lines.push(t("unknownItem", { n: command.n }))
      continue
    }
    if (!open.has(item.interactionId)) {
      lines.push(t("alreadyDecided", { n: command.n }))
      continue
    }
    const delivery = await attachSession(item.sessionId).respond(
      parseAnswers([
        { interactionId: item.interactionId, optionId: command.answer },
      ]),
      { auth, idempotencyKey: `email:${emailId}:${command.n}` }
    )
    open.delete(item.interactionId)
    const decided = t(command.answer === "approve" ? "approved" : "declined", {
      title: item.title,
    })
    const reply = (await delivery.result()).reply?.trim()
    lines.push(
      t("done_reply", { outcome: reply ? `${decided} ${reply}` : decided })
    )
  }
  if (commands.length === 0) lines.push(t("notUnderstood"))
  const still = digest.items.filter((item) => open.has(item.interactionId))
  lines.push(
    still.length
      ? t("stillWaiting", { items: still.map((item) => item.n).join(", ") })
      : t("nothingLeft")
  )
  const { createEmailSender } = await import("@eve-super-agent/email/send")
  const answer = renderDigestAnswer(digest.email, email.subject ?? "", lines)
  await createEmailSender()({
    ...answer,
    replyTo: (email.to ?? []).find((address) => digestIdOf(address)),
    ...(email.message_id
      ? {
          headers: {
            "In-Reply-To": email.message_id,
            References: email.message_id,
          },
        }
      : {}),
  })
}

export default defineChannel({
  routes: [
    POST("/eve/v1/email", async (request, { attachSession, waitUntil }) => {
      const body = await request.text()
      if (!signedByResend(request, body))
        return new Response("unauthorized", { status: 401 })
      let event: { type?: string; data?: { email_id?: string } }
      try {
        event = JSON.parse(body) as typeof event
      } catch {
        return new Response("bad request", { status: 400 })
      }
      const emailId = event.data?.email_id
      if (
        event.type === "email.received" &&
        emailId &&
        process.env.DATABASE_URL
      )
        waitUntil(
          answerReply(emailId, attachSession).catch((error: unknown) =>
            console.error("[email] could not answer a reply", error)
          )
        )
      return new Response(null, { status: 204 })
    }),
  ],
})
