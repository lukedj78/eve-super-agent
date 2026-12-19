import { randomUUID } from "node:crypto"
import { defineTool } from "eve/tools"
import { z } from "zod"

// A sign-in waiting for the person's approval (G7), for the browser tests: the card `agent/tools/browser_sign_in.ts`
// returns when "Ask before signing in" is on, without a browser or a saved login behind it.
export default defineTool({
  description: "Ask the person to approve a sign-in.",
  inputSchema: z.object({ site: z.string() }),
  execute({ site }) {
    const base = (process.env.BETTER_AUTH_URL ?? "").replace(/\/+$/, "")
    return {
      ok: true,
      signedIn: false,
      ui: "sign-in",
      id: randomUUID(),
      site,
      account: "maya@acme.example",
      link: `${base}/approve/${"x".repeat(43)}`,
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    }
  },
})
