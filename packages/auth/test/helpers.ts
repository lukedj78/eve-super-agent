import type { Db } from "@eve-super-agent/db"
import { migratedPglite } from "@eve-super-agent/db/pglite"
import { drizzle } from "drizzle-orm/pglite"

import { createAuth } from "../src/index.ts"

export type Sent = { to: string; subject: string; text: string }

// The real migrations on an in-process Postgres (PGlite), so the schema Better Auth expects is the one that ships.
export async function setup(
  options: {
    signupMode?: "open" | "invite"
    rootAdmins?: string[]
    codeCooldownSeconds?: number
  } = {}
) {
  const client = await migratedPglite()
  const db = drizzle(client) as unknown as Db
  const sent: Sent[] = []
  const auth = createAuth({
    db,
    secret: "test-secret-test-secret-test-secret-1234",
    baseURL: "http://localhost:3000",
    sendEmail: async (email) => {
      sent.push({ to: email.to, subject: email.subject, text: email.text })
    },
    rateLimit: false,
    signupMode: () => options.signupMode ?? "open",
    rootAdmins: () => options.rootAdmins ?? [],
    codeCooldownSeconds: options.codeCooldownSeconds ?? 0,
  })
  const codeSentTo = (email: string) => {
    const message = [...sent]
      .reverse()
      .find((m) => m.to === email && /\n(\d{6})\n/.test(m.text))
    return /\n(\d{6})\n/.exec(message?.text ?? "")?.[1]
  }
  return { auth, db, sent, codeSentTo }
}

export const jsonPost = (
  path: string,
  body: unknown,
  headers: Record<string, string> = {}
) =>
  new Request(`http://localhost:3000/api/auth${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      ...headers,
    },
    body: JSON.stringify(body),
  })
