import { type ChildProcess, execFile, spawn } from "node:child_process"
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer } from "node:net"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import type { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { createDb } from "@eve-super-agent/db"
import { migratedPglite } from "@eve-super-agent/db/pglite"

// What the cross-tenant eval (this folder) and the browser tests (apps/web/e2e) both stand on: a throwaway Postgres
// (PGlite behind a socket, the real migrations) and the real agent, built and started in production mode, so
// `localDev()` admits nobody and every request goes through the same route auth as on Vercel. No network, no model.

const run = promisify(execFile)
const agentDir = fileURLToPath(new URL("../../", import.meta.url))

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

/**
 * PGlite is one session for every connection, and the socket server lets connections take turns message by message unless
 * a transaction is open. A driver's query is several messages (Parse, Bind, Describe, Execute, then Sync), so two
 * connections could mix theirs and get each other's rows. The session counts as busy from the first message to the Sync.
 */
function serveWholeQueries(pg: PGlite) {
  const extended = new Set([..."PBDECH"].map((c) => c.charCodeAt(0)))
  const ends = new Set([..."SQ"].map((c) => c.charCodeAt(0)))
  let open = false
  const isInTransaction = pg.isInTransaction.bind(pg)
  pg.isInTransaction = () => open || isInTransaction()
  const execProtocolRawStream = pg.execProtocolRawStream.bind(pg)
  pg.execProtocolRawStream = (message, options) => {
    const type = message[0]
    if (type !== undefined && extended.has(type)) open = true
    else if (type !== undefined && ends.has(type)) open = false
    return execProtocolRawStream(message, options)
  }
  // A connection that drops half way: the server rolls back, and no Sync is coming any more.
  const exec = pg.exec.bind(pg)
  pg.exec = (query, options) => {
    if (query.trim().toUpperCase() === "ROLLBACK") open = false
    return exec(query, options)
  }
}

export async function startDatabase() {
  const pg = await migratedPglite()
  serveWholeQueries(pg)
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

/**
 * Builds the real agent with `fixture` (a mock model) in place of agent.ts, and starts it in production mode. `name` is
 * the folder it is assembled in, under .isolation/ (ignored by git), so two suites never share one.
 */
export async function startAgent({
  name,
  fixture,
  tools,
  teamModel,
  databaseUrl,
  secret,
  appUrl,
  port: wantedPort,
  env: extraEnv,
}: {
  name: string
  fixture: URL
  /** A folder of tools for this suite only, added to the agent's own (agent/tools). */
  tools?: URL
  /** A model for the agent's team members (agent/lib/team-model.ts), so a suite's subagents are scripted too. */
  teamModel?: URL
  databaseUrl: string
  secret: string
  appUrl: string
  port?: number
  /** Settings for this suite only, such as a channel's keys and a stand-in for its service. */
  env?: Record<string, string>
}) {
  const workDir = `${agentDir}.isolation/${name}/`
  rmSync(workDir, { recursive: true, force: true })
  mkdirSync(workDir, { recursive: true })
  cpSync(`${agentDir}agent`, `${workDir}agent`, { recursive: true })
  cpSync(fileURLToPath(fixture), `${workDir}agent/agent.ts`)
  // The fixture's mock model is none of the deployment's providers, so their quarter-hourly check (B11) has nothing true
  // to say here: with no keys it would record that no provider answers, and the chat would close mid-run. A suite that
  // needs that state sets it itself (browser-tools/set_providers.ts).
  rmSync(`${workDir}agent/schedules/providers.ts`, { force: true })
  if (teamModel)
    cpSync(fileURLToPath(teamModel), `${workDir}agent/lib/team-model.ts`)
  if (tools)
    cpSync(fileURLToPath(tools), `${workDir}agent/tools`, { recursive: true })
  const eve = JSON.parse(readFileSync(`${agentDir}package.json`, "utf8"))
    .dependencies.eve as string
  writeFileSync(
    `${workDir}package.json`,
    JSON.stringify({
      name: `${name}-agent`,
      private: true,
      type: "module",
      dependencies: { eve },
    })
  )
  const bin = `${agentDir}node_modules/.bin/eve`
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    DATABASE_URL: databaseUrl,
    BETTER_AUTH_SECRET: secret,
    BETTER_AUTH_URL: appUrl,
    EVE_TELEMETRY_DISABLED: "1",
    ...extraEnv,
  }
  await run(bin, ["build"], { cwd: workDir, env, maxBuffer: 64 * 1024 * 1024 })
  const port = wantedPort ?? (await freePort())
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
