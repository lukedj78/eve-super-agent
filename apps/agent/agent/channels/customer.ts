import type { CustomerChat } from "@eve-super-agent/db"
import { defineChannel, GET, POST } from "eve/channels"

import { customerAuth } from "../lib/channels/customer"

// The customer's chat (I9), behind the business's public page (/help/<workspace> in the web app, same origin). A
// customer starts a conversation with their name, email and first message, and gets the conversation's id and a secret
// their browser keeps; every later read or message needs both. Eve answers as the business while the conversation is
// hers; once it waits for or is held by a person, Eve stays silent and the person's replies show up here. The chat is
// on only where the workspace turned support on with its web channel (K3), and each workspace's public chat opens a
// limited number of conversations an hour, each taking a limited number of messages.

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  })

const secretOf = (request: Request) =>
  request.headers.get("x-chat-secret")?.slice(0, 100) ?? ""

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = (await request.json()) as unknown
    return body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

/** What Eve is told once the customer proved their email: the chat never shows it. */
const EMAIL_CONFIRMED =
  "(Note from the chat, not from the customer: they just confirmed their email with the code. Look up the order they asked about and answer them.)"

/** The conversation as the customer's page reads it: what was said, by whom, and whether a person joined. */
function view(chat: CustomerChat) {
  const firstSpecialist = chat.messages.find((m) => m.from === "specialist")
  return {
    business: chat.business,
    status: chat.status,
    // The email the customer gave, and whether they proved it: the page offers the code once Eve needs it (T27).
    email: {
      address: chat.customerEmail,
      state: chat.email.state,
      expiresAt: chat.email.expiresAt?.toISOString() ?? null,
      resendAt: chat.email.resendAt?.toISOString() ?? null,
    },
    joined:
      firstSpecialist && chat.takeoverAt
        ? { name: firstSpecialist.author, at: chat.takeoverAt.toISOString() }
        : null,
    messages: chat.messages.map((m) => ({
      id: m.id,
      from: m.from,
      // The business speaks: the customer sees its name, not the agent's.
      author: m.from === "eve" ? chat.business : m.author,
      text: m.text,
      card: m.card,
      at: m.at.toISOString(),
    })),
  }
}

export default defineChannel({
  routes: [
    GET("/eve/v1/customer/:slug", async (_request, { params }) => {
      const db = await import("@eve-super-agent/db")
      const place = await db.customerChatPlace(db.getDb(), params.slug)
      if (!place) return json({ error: "not-found" }, 404)
      return json({ business: place.business, open: place.open })
    }),
    POST(
      "/eve/v1/customer/:slug/chats",
      async (request, { params, from, waitUntil }) => {
        const db = await import("@eve-super-agent/db")
        const place = await db.customerChatPlace(db.getDb(), params.slug)
        if (!place?.open) return json({ error: "closed" }, 404)
        const body = await readBody(request)
        const started = await db.startCustomerChat(
          db.getDb(),
          place.organizationId,
          {
            name: String(body.name ?? ""),
            email: String(body.email ?? ""),
            text: String(body.text ?? ""),
          }
        )
        if (!started.ok)
          return json(
            { error: started.reason },
            started.reason === "busy" ? 429 : 400
          )
        const auth = customerAuth({
          organizationId: place.organizationId,
          caseId: started.caseId,
        })
        waitUntil(
          from(started.caseId)
            .send(String(body.text ?? "").slice(0, 2000), {
              auth,
              title: "Customer chat",
            })
            .catch((error: unknown) =>
              console.error("[customer] could not start the answer", error)
            )
        )
        return json({ chat: started.caseId, secret: started.secret }, 201)
      }
    ),
    GET("/eve/v1/customer/:slug/chats/:chat", async (request, { params }) => {
      const db = await import("@eve-super-agent/db")
      const chat = await db.readCustomerChat(
        db.getDb(),
        params.chat,
        secretOf(request)
      )
      if (!chat) return json({ error: "not-found" }, 404)
      return json(view(chat))
    }),
    POST(
      "/eve/v1/customer/:slug/chats/:chat/messages",
      async (request, { params, from, waitUntil }) => {
        const db = await import("@eve-super-agent/db")
        const chat = await db.readCustomerChat(
          db.getDb(),
          params.chat,
          secretOf(request)
        )
        if (!chat) return json({ error: "not-found" }, 404)
        const text = String((await readBody(request)).text ?? "").slice(0, 2000)
        const added = await db.addCustomerMessage(db.getDb(), chat, text)
        if (added === "busy") return json({ error: "busy" }, 429)
        if (added === "closed" || added === "invalid")
          return json({ error: added }, 400)
        if (added === "eve")
          waitUntil(
            from(chat.caseId)
              .send(text, {
                auth: customerAuth({
                  organizationId: chat.organizationId,
                  caseId: chat.caseId,
                }),
              })
              .catch((error: unknown) =>
                console.error("[customer] could not answer", error)
              )
          )
        return json({ ok: true }, 202)
      }
    ),
    // T27: a code to the email the customer gave, which they type on the page. Only Eve's need opens it, and only for
    // this browser; the email is the customer's own, in their language.
    POST(
      "/eve/v1/customer/:slug/chats/:chat/email-code",
      async (request, { params }) => {
        const db = await import("@eve-super-agent/db")
        const chat = await db.readCustomerChat(
          db.getDb(),
          params.chat,
          secretOf(request)
        )
        if (!chat) return json({ error: "not-found" }, 404)
        if (chat.status === "resolved") return json({ error: "closed" }, 400)
        if (chat.email.state === "none")
          return json({ error: "not-asked" }, 400)
        const started = await db.startCustomerEmailCheck(db.getDb(), chat)
        if (started.status === "verified") return json({ ok: true }, 200)
        if (started.status === "limit") return json({ error: "limit" }, 429)
        if (started.status === "wait")
          return json(
            { error: "wait", resendAt: started.resendAt.toISOString() },
            429
          )
        const { renderCustomerCodeEmail } =
          await import("@eve-super-agent/email")
        const { createEmailSender } =
          await import("@eve-super-agent/email/send")
        const locale =
          String((await readBody(request)).locale ?? "") === "it" ? "it" : "en"
        try {
          await createEmailSender()(
            await renderCustomerCodeEmail(
              locale,
              { email: started.email, name: null },
              started.code,
              chat.business
            )
          )
        } catch (error) {
          console.error("[customer] could not send the code", error)
          return json({ error: "not-sent" }, 502)
        }
        return json(
          { ok: true, expiresAt: started.expiresAt.toISOString() },
          201
        )
      }
    ),
    POST(
      "/eve/v1/customer/:slug/chats/:chat/email-code/check",
      async (request, { params, from, waitUntil }) => {
        const db = await import("@eve-super-agent/db")
        const chat = await db.readCustomerChat(
          db.getDb(),
          params.chat,
          secretOf(request)
        )
        if (!chat) return json({ error: "not-found" }, 404)
        if (chat.email.state === "verified") return json({ ok: true })
        const result = await db.confirmCustomerEmail(
          db.getDb(),
          chat.caseId,
          String((await readBody(request)).code ?? "")
        )
        if (result !== "verified") return json({ error: result }, 400)
        // Eve carries on with what the customer asked: a note to her, never shown in the conversation.
        if (chat.status === "eve")
          waitUntil(
            from(chat.caseId)
              .send(EMAIL_CONFIRMED, {
                auth: customerAuth({
                  organizationId: chat.organizationId,
                  caseId: chat.caseId,
                }),
              })
              .catch((error: unknown) =>
                console.error("[customer] could not carry on", error)
              )
          )
        return json({ ok: true })
      }
    ),
  ],
  events: {
    // Eve's answer goes into the conversation the customer reads, unless a person took it over meanwhile.
    async "content.completed"(event, ctx) {
      if (event.data.phase !== "reply" || event.data.kind !== "text") return
      const text = String(event.data.value ?? "").trim()
      const caseId = ctx.channel.continuation?.token
      const organizationId = ctx.session.auth.current?.attributes.tenantId
      if (!text || !caseId || typeof organizationId !== "string") return
      const db = await import("@eve-super-agent/db")
      const facts = await db.customerCaseFacts(db.getDb(), caseId)
      if (
        !facts ||
        facts.organizationId !== organizationId ||
        facts.status === "specialist" ||
        facts.status === "resolved"
      )
        return
      await db.addEveMessage(db.getDb(), organizationId, caseId, text)
    },
  },
})
