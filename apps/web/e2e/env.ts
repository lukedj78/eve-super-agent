import { tmpdir } from "node:os"
import { join } from "node:path"

export const ci = process.env.CI !== undefined

/** What the stack (stack.ts) and the tests agree on. */
export const port = 3100
// localhost, not 127.0.0.1: a passkey belongs to a domain, never to an IP address (WebAuthn).
export const baseURL = `http://localhost:${port}`
/** Where `next build` points /eve/v1 when nothing else is set (eve's EVE_NEXT_PRODUCTION_PORT). */
export const agentPort = 4274
/** The app's output: with no email provider it prints each email, and the tests read the sign-in codes here. */
export const appLog = join(tmpdir(), `eve-super-agent-e2e-${port}.log`)
