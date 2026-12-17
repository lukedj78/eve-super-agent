import { createAuth } from "@eve-super-agent/auth"
import { type createDb, schema } from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"

// The pieces of the cross-tenant eval on top of stack.ts: the app's Better Auth on the same database to sign people up,
// and a small client of the agent's routes.

export const SECRET = "isolation-eval-secret-isolation-eval-secret"
export const APP_URL = "http://localhost:3000"

export type Person = { email: string; userId: string; cookie: string }

/** The app's Better Auth on the eval database, with the codes kept in memory instead of mailed. */
export function createPeople(db: ReturnType<typeof createDb>) {
  const sent: { to: string; text: string }[] = []
  const auth = createAuth({
    db,
    secret: SECRET,
    baseURL: APP_URL,
    sendEmail: async (email) => {
      sent.push({ to: email.to, text: email.text })
    },
    rateLimit: false,
    codeCooldownSeconds: 0,
  })
  const post = async (path: string, body: unknown, cookie?: string) => {
    const response = await auth.handler(
      new Request(`${APP_URL}/api/auth${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: APP_URL,
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      })
    )
    if (response.status !== 200)
      throw new Error(`${path}: ${response.status} ${await response.text()}`)
    return response
  }
  const cookieOf = (response: Response) =>
    response.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ")

  return {
    auth,
    /** Signs a person in with an email code (the first code opens the account); returns their session cookie. */
    async signIn(email: string): Promise<Person> {
      await post("/email-otp/send-verification-otp", { email, type: "sign-in" })
      const message = [...sent].reverse().find((m) => m.to === email)
      const otp = /\n(\d{6})\n/.exec(message?.text ?? "")?.[1]
      const response = await post("/sign-in/email-otp", {
        email,
        otp,
        name: "Person",
      })
      const { user } = (await response.json()) as { user: { id: string } }
      return { email, userId: user.id, cookie: cookieOf(response) }
    },
    /** Opens a workspace as its owner and makes it the active one; returns its id. */
    async createWorkspace(person: Person, name: string): Promise<string> {
      const response = await post(
        "/organization/create",
        { name, slug: name.toLowerCase().replace(/\W+/g, "-") },
        person.cookie
      )
      return ((await response.json()) as { id: string }).id
    },
    async setActive(person: Person, organizationId: string) {
      await post("/organization/set-active", { organizationId }, person.cookie)
    },
    async addMember(organizationId: string, person: Person, role = "member") {
      await db.insert(schema.member).values({
        id: crypto.randomUUID(),
        organizationId,
        userId: person.userId,
        role,
        createdAt: new Date(),
      })
    },
    async removeMember(organizationId: string, person: Person) {
      await db
        .delete(schema.member)
        .where(
          and(
            eq(schema.member.organizationId, organizationId),
            eq(schema.member.userId, person.userId)
          )
        )
    },
    async signOut(person: Person) {
      await post("/sign-out", {}, person.cookie)
    },
  }
}

/** One NDJSON line of a session stream: recorded facts in a batch, a live progress event, or a heartbeat. */
type StreamLine = { facts?: { type: string }[]; [k: string]: unknown }

/** A small client for /eve/v1 that speaks as one person (their cookie), or as nobody. */
export function asCaller(base: string, cookie?: string) {
  const headers = (json: boolean): Record<string, string> => ({
    ...(cookie ? { cookie } : {}),
    ...(json ? { "content-type": "application/json" } : {}),
  })
  return {
    post: (path: string, body?: unknown) =>
      fetch(`${base}/eve/v1${path}`, {
        method: "POST",
        headers: headers(body !== undefined),
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    get: (path: string) =>
      fetch(`${base}/eve/v1${path}`, { headers: headers(false) }),
    /** The recorded events of a session (no follow), or the status when refused. */
    async events(
      sessionId: string
    ): Promise<{ status: number; events: StreamLine[] }> {
      const response = await fetch(
        `${base}/eve/v1/session/${sessionId}/stream?follow=false`,
        {
          headers: headers(false),
        }
      )
      if (!response.ok) return { status: response.status, events: [] }
      const text = await response.text()
      return {
        status: response.status,
        events: text
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line)),
      }
    },
  }
}

/** Waits until the session's stream records a settled turn for the n-th time, and returns the stream's text. */
export async function waitForTurns(
  client: ReturnType<typeof asCaller>,
  sessionId: string,
  turns = 1
) {
  const deadline = Date.now() + 30_000
  for (;;) {
    const { status, events } = await client.events(sessionId)
    if (status !== 200) throw new Error(`stream refused: ${status}`)
    const settled = events
      .flatMap((e) => (Array.isArray(e.facts) ? e.facts : []))
      .filter((f) => f.type === "turn.settled")
    if (settled.length >= turns) return JSON.stringify(events)
    if (Date.now() > deadline)
      throw new Error(
        `no settled turn: ${JSON.stringify(events).slice(0, 2000)}`
      )
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}
