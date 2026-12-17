import { type ChildProcess, execFile, spawn } from "node:child_process"
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createServer } from "node:net"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { createAuth } from "@eve-super-agent/auth"
import { createDb, schema } from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"

// The pieces of the cross-tenant eval: a throwaway Postgres (PGlite behind a socket, the real migrations), the app's
// Better Auth on it to sign people up, and the real agent built and started in production mode, so `localDev()` admits
// nobody and every request goes through the same route auth as on Vercel. No network, no model, no account.

const run = promisify(execFile)
const agentDir = fileURLToPath(new URL("../../", import.meta.url))
const migrationsDir = fileURLToPath(
  new URL("../../../../packages/db/migrations/", import.meta.url)
)
/** Where the eval agent is assembled and built; ignored by git. */
const workDir = `${agentDir}.isolation/`

export const SECRET = "isolation-eval-secret-isolation-eval-secret"
export const APP_URL = "http://localhost:3000"

async function freePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const server = createServer()
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      server.close(() =>
        resolve(typeof address === "object" && address ? address.port : 0)
      )
    })
  })
}

export async function startDatabase() {
  const pg = await PGlite.create()
  for (const file of readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    for (const statement of readFileSync(
      `${migrationsDir}${file}`,
      "utf8"
    ).split("--> statement-breakpoint"))
      await pg.exec(statement)
  const port = await freePort()
  const server = new PGLiteSocketServer({
    db: pg,
    port,
    host: "127.0.0.1",
    maxConnections: 20,
  })
  await server.start()
  const url = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`
  const db = createDb(url)
  return {
    url,
    db,
    async stop() {
      await db.$client.end()
      await server.stop()
      await pg.close()
    },
  }
}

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

/** Builds the real agent with the mock model of fixture-agent.ts, and starts it in production mode. */
export async function startAgent(databaseUrl: string) {
  rmSync(workDir, { recursive: true, force: true })
  mkdirSync(workDir, { recursive: true })
  cpSync(`${agentDir}agent`, `${workDir}agent`, { recursive: true })
  cpSync(
    fileURLToPath(new URL("./fixture-agent.ts", import.meta.url)),
    `${workDir}agent/agent.ts`
  )
  const eve = JSON.parse(readFileSync(`${agentDir}package.json`, "utf8"))
    .dependencies.eve as string
  writeFileSync(
    `${workDir}package.json`,
    JSON.stringify({
      name: "isolation-eval-agent",
      private: true,
      type: "module",
      dependencies: { eve },
    })
  )
  const bin = `${agentDir}node_modules/.bin/eve`
  const env = {
    ...process.env,
    NODE_ENV: "production",
    DATABASE_URL: databaseUrl,
    BETTER_AUTH_SECRET: SECRET,
    BETTER_AUTH_URL: APP_URL,
    EVE_TELEMETRY_DISABLED: "1",
  }
  await run(bin, ["build"], { cwd: workDir, env, maxBuffer: 64 * 1024 * 1024 })
  const port = await freePort()
  const child: ChildProcess = spawn(
    bin,
    ["start", "--port", String(port), "--host", "127.0.0.1"],
    {
      cwd: workDir,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    }
  )
  let log = ""
  child.stdout?.on("data", (chunk) => (log += chunk))
  child.stderr?.on("data", (chunk) => (log += chunk))
  const base = `http://127.0.0.1:${port}`
  const deadline = Date.now() + 60_000
  for (;;) {
    try {
      if ((await fetch(`${base}/eve/v1/health`)).ok) break
    } catch {
      // not listening yet
    }
    if (child.exitCode !== null || Date.now() > deadline)
      throw new Error(`the agent did not start:\n${log}`)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return {
    base,
    log: () => log,
    async stop() {
      child.kill("SIGTERM")
      await new Promise((resolve) =>
        child.exitCode !== null ? resolve(null) : child.once("exit", resolve)
      )
      rmSync(workDir, { recursive: true, force: true })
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
