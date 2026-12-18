// Everything the browser tests run against, in one process: the database, the agent, the app. Stops with it.
//   node e2e/stack.ts   (the app has to be built: pnpm build)
import { spawn } from "node:child_process"
import { createWriteStream } from "node:fs"
import { fileURLToPath } from "node:url"

import { startAgent, startDatabase } from "../../agent/test/e2e/stack.ts"
import { agentPort, appLog, baseURL, port } from "./env.ts"

const secret = "browser-tests-only-secret-browser-tests-only"

const database = await startDatabase()
const agent = await startAgent({
  name: "browser-tests",
  fixture: new URL("../../agent/test/e2e/browser-agent.ts", import.meta.url),
  tools: new URL("../../agent/test/e2e/browser-tools/", import.meta.url),
  databaseUrl: database.url,
  secret,
  appUrl: baseURL,
  port: agentPort,
  // The emails the agent sends itself (a customer's code, I9) are printed instead of sent, like the app's: no provider.
  // Eve's browser on the Chromium the tests drive (D1, D2): nothing is spent.
  env: {
    NODE_ENV: "test",
    RESEND_API_KEY: "",
    EMAIL_REDIRECT_TO: "",
    RESEND_DEV_TO: "",
    EVE_BROWSER: "local",
    ...(process.env.EVE_BROWSER_EXECUTABLE
      ? { EVE_BROWSER_EXECUTABLE: process.env.EVE_BROWSER_EXECUTABLE }
      : {}),
  },
})

const log = createWriteStream(appLog)
const app = spawn(
  fileURLToPath(new URL("../node_modules/.bin/next", import.meta.url)),
  ["start", "--port", String(port)],
  {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      // The build is the production one; "test" makes the email sender print instead of asking for a provider.
      NODE_ENV: "test",
      DATABASE_URL: database.url,
      BETTER_AUTH_SECRET: secret,
      BETTER_AUTH_URL: baseURL,
      SIGNUP_MODE: "open",
      // The boards (a design tool, off in production) for alignment.e2e.ts, which measures every page on them.
      EVE_BOARDS: "1",
      // Empty, whatever the shell has: no email ever leaves a test.
      RESEND_API_KEY: "",
      EMAIL_REDIRECT_TO: "",
      RESEND_DEV_TO: "",
      // No OAuth app, whatever the shell has: the integrations page shows every service as not set up.
      ...Object.fromEntries(
        ["GOOGLE", "GITHUB", "SLACK", "LINEAR", "NOTION"].flatMap((app) => [
          [`${app}_CLIENT_ID`, ""],
          [`${app}_CLIENT_SECRET`, ""],
        ])
      ),
      // No channel app either (H7): Discord's bot and the GitHub App.
      ...Object.fromEntries(
        [
          "DISCORD_CLIENT_ID",
          "DISCORD_CLIENT_SECRET",
          "DISCORD_BOT_TOKEN",
          "GITHUB_APP_SLUG",
          "GITHUB_APP_ID",
          "GITHUB_APP_PRIVATE_KEY",
        ].map((name) => [name, ""])
      ),
      // A few made-up numbers (555-01xx is reserved for fiction): each person who opens the agent number page takes one.
      EVE_MESSAGING_NUMBERS: Array.from(
        { length: 20 },
        (_, i) => `+120255501${String(i + 50)}`
      ).join(","),
      EVE_AGENT_EMAIL: "",
      // Calls (C1, C2) hear through the browser, which costs nothing; the tests type instead of speaking.
      EVE_VOICE: "browser",
      // The agent is already up: any value keeps `next start` from starting apps/agent itself.
      EVE_NEXT_PRODUCTION_ORIGIN: `http://127.0.0.1:${agentPort}`,
    },
  }
)
for (const stream of [app.stdout, app.stderr]) {
  stream.pipe(log, { end: false })
  stream.pipe(process.stdout, { end: false })
}

let stopping = false
async function stop(code: number) {
  if (stopping) return
  stopping = true
  app.kill("SIGTERM")
  await agent.stop()
  await database.stop()
  process.exit(code)
}
app.once("exit", (code) => void stop(code ?? 1))
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => void stop(0))
