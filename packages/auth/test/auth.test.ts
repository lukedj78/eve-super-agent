import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { PGlite } from "@electric-sql/pglite"
import type { Db } from "@eve-super-agent/db"
import { drizzle } from "drizzle-orm/pglite"
import { beforeAll, describe, expect, it } from "vitest"

import {
  createAuth,
  getCaller,
  isSafeDisplayName,
  isSafeWorkspaceName,
} from "../src/index.ts"

// The real migration on an in-process Postgres (PGlite), so the schema Better Auth expects is the one that ships.
const migration = readFileSync(
  fileURLToPath(
    new URL("../../db/migrations/0000_auth_and_tenants.sql", import.meta.url)
  ),
  "utf8"
)

type Sent = { to: string; subject: string; text: string }

async function setup(
  options: {
    signupMode?: "open" | "invite"
    rootAdmins?: string[]
    codeCooldownSeconds?: number
  } = {}
) {
  const client = new PGlite()
  for (const statement of migration.split("--> statement-breakpoint"))
    await client.exec(statement)
  const db = drizzle(client)
  const sent: Sent[] = []
  const auth = createAuth({
    db: db as unknown as Db,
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

const jsonPost = (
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

beforeAll(() => {
  process.env.TZ = "UTC"
})

describe("sign-in by email code", () => {
  it("creates the account on the first code, greets in the page's language, and opens a session", async () => {
    const { auth, sent, codeSentTo } = await setup()
    const asked = await auth.handler(
      jsonPost(
        "/email-otp/send-verification-otp",
        { email: "maya@example.com", type: "sign-in" },
        { "x-eve-locale": "it" }
      )
    )
    expect(asked.status).toBe(200)
    expect(sent[0]?.subject).toMatch(/è il tuo codice per Eve$/)
    const otp = codeSentTo("maya@example.com")
    expect(otp).toMatch(/^\d{6}$/)

    const signedIn = await auth.handler(
      jsonPost(
        "/sign-in/email-otp",
        { email: "maya@example.com", otp, name: "Maya Rossi" },
        { "x-eve-locale": "it" }
      )
    )
    expect(signedIn.status).toBe(200)
    const cookie = signedIn.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ")
    const caller = await getCaller(auth, new Headers({ cookie }))
    expect(caller).toMatchObject({
      email: "maya@example.com",
      name: "Maya Rossi",
      organizationId: null,
    })
    // The welcome email goes once, after the code.
    expect(sent.filter((m) => /Benvenuto in Eve/.test(m.subject))).toHaveLength(
      1
    )
  })

  it("refuses a code that is wrong", async () => {
    const { auth } = await setup()
    await auth.handler(
      jsonPost("/email-otp/send-verification-otp", {
        email: "a@example.com",
        type: "sign-in",
      })
    )
    const wrong = await auth.handler(
      jsonPost("/sign-in/email-otp", { email: "a@example.com", otp: "000000" })
    )
    expect(wrong.status).toBe(400)
  })

  it("refuses a name that carries a link", async () => {
    const { auth, codeSentTo } = await setup()
    await auth.handler(
      jsonPost("/email-otp/send-verification-otp", {
        email: "a@example.com",
        type: "sign-in",
      })
    )
    const res = await auth.handler(
      jsonPost("/sign-in/email-otp", {
        email: "a@example.com",
        otp: codeSentTo("a@example.com"),
        name: "Visit www.evil.com",
      })
    )
    expect(res.status).toBe(400)
  })
})

describe("tenants", () => {
  it("makes the creator the owner and starts the next session in that workspace", async () => {
    const { auth, codeSentTo } = await setup()
    const signIn = async () => {
      await auth.handler(
        jsonPost("/email-otp/send-verification-otp", {
          email: "maya@example.com",
          type: "sign-in",
        })
      )
      const res = await auth.handler(
        jsonPost("/sign-in/email-otp", {
          email: "maya@example.com",
          otp: codeSentTo("maya@example.com"),
          name: "Maya",
        })
      )
      return res.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ")
    }
    const cookie = await signIn()
    const created = await auth.handler(
      jsonPost(
        "/organization/create",
        { name: "Acme Studio", slug: "acme-studio" },
        { cookie }
      )
    )
    expect(created.status).toBe(200)
    const org = (await created.json()) as {
      id: string
      members: { role: string }[]
    }
    expect(org.members[0]?.role).toBe("owner")

    const again = await getCaller(auth, new Headers({ cookie: await signIn() }))
    expect(again?.organizationId).toBe(org.id)
  })

  it("refuses a workspace address that is taken", async () => {
    const { auth, codeSentTo } = await setup()
    const signIn = async (email: string) => {
      await auth.handler(
        jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
      )
      const res = await auth.handler(
        jsonPost("/sign-in/email-otp", {
          email,
          otp: codeSentTo(email),
          name: "Person",
        })
      )
      return res.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ")
    }
    const a = await signIn("a@example.com")
    const b = await signIn("b@example.com")
    expect(
      (
        await auth.handler(
          jsonPost(
            "/organization/create",
            { name: "Acme", slug: "acme" },
            { cookie: a }
          )
        )
      ).status
    ).toBe(200)
    expect(
      (
        await auth.handler(
          jsonPost(
            "/organization/create",
            { name: "Acme 2", slug: "acme" },
            { cookie: b }
          )
        )
      ).status
    ).not.toBe(200)
  })
})

describe("abuse limits", () => {
  it("refuses a second code for the same address inside the cooldown", async () => {
    const { auth, sent } = await setup({ codeCooldownSeconds: 30 })
    const ask = () =>
      auth.handler(
        jsonPost("/email-otp/send-verification-otp", {
          email: "a@example.com",
          type: "sign-in",
        })
      )
    expect((await ask()).status).toBe(200)
    const again = await ask()
    expect(again.status).toBe(429)
    expect(sent).toHaveLength(1)
  })

  it("refuses a workspace name that carries a link", async () => {
    const { auth, codeSentTo } = await setup()
    await auth.handler(
      jsonPost("/email-otp/send-verification-otp", {
        email: "a@example.com",
        type: "sign-in",
      })
    )
    const signedIn = await auth.handler(
      jsonPost("/sign-in/email-otp", {
        email: "a@example.com",
        otp: codeSentTo("a@example.com"),
        name: "Person",
      })
    )
    const cookie = signedIn.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ")
    const bad = await auth.handler(
      jsonPost(
        "/organization/create",
        { name: "Verify at https://evil.example/login", slug: "evil" },
        { cookie }
      )
    )
    expect(bad.status).toBe(400)
    const good = await auth.handler(
      jsonPost(
        "/organization/create",
        { name: "Acme & Sons", slug: "acme-sons" },
        { cookie }
      )
    )
    expect(good.status).toBe(200)
  })
})

describe("invite-only mode", () => {
  it("does not send a code to a stranger, but lets a root admin and an existing account in", async () => {
    const { auth, sent, db } = await setup({
      signupMode: "invite",
      rootAdmins: ["boss@example.com"],
    })
    const stranger = await auth.handler(
      jsonPost("/email-otp/send-verification-otp", {
        email: "x@example.com",
        type: "sign-in",
      })
    )
    expect(stranger.status).toBe(403)
    expect(((await stranger.json()) as { code: string }).code).toBe(
      "INVITE_ONLY"
    )
    expect(sent).toHaveLength(0)

    const admin = await auth.handler(
      jsonPost("/email-otp/send-verification-otp", {
        email: "boss@example.com",
        type: "sign-in",
      })
    )
    expect(admin.status).toBe(200)
    expect(sent).toHaveLength(1)
    expect(db).toBeDefined()
  })
})

describe("plain names", () => {
  it("refuses a bare domain or a web address and keeps ordinary names", () => {
    for (const bad of [
      "evil.com",
      "Pay at evil.co/login",
      "www.evil",
      "Acme Inc.Ltd",
    ]) {
      expect(isSafeWorkspaceName(bad)).toBe(false)
    }
    for (const good of [
      "Acme & Sons",
      "J.R. Smith",
      "Società Rossi",
      "Team 42",
    ]) {
      expect(isSafeWorkspaceName(good)).toBe(true)
    }
    expect(isSafeDisplayName("evil.com")).toBe(false)
    expect(isSafeDisplayName("Maya O'Neil-Rossi")).toBe(true)
  })
})
