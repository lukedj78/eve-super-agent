import {
  type Db,
  parseNumberPool,
  readTextSignIn,
  startTextSignIn,
  takeTextSignIn,
} from "@eve-super-agent/db"
import type { BetterAuthPlugin } from "better-auth"
import { APIError, createAuthEndpoint } from "better-auth/api"
import { setSessionCookie } from "better-auth/cookies"

// Signing in by text (A4): the browser's three calls. `start` gives the code to show and the secret the browser keeps;
// `status` says whether the text came (only to the browser with the secret); `finish` turns an approved sign-in into this
// browser's session, once. Approving happens in the agent, where the text arrives (apps/agent/agent/channels/twilio.ts).

/** The id and secret a browser sends back: strings of a sane length, or nothing. */
function pairOf(body: unknown): { id: string; secret: string } | null {
  if (!body || typeof body !== "object") return null
  const { id, secret } = body as Record<string, unknown>
  if (typeof id !== "string" || typeof secret !== "string") return null
  if (id.length === 0 || id.length > 64) return null
  if (secret.length === 0 || secret.length > 128) return null
  return { id, secret }
}

/** True when this deployment has agent numbers to text (`EVE_MESSAGING_NUMBERS`): without one there is nowhere to send the code. */
export const textSignInReady = () =>
  parseNumberPool(process.env.EVE_MESSAGING_NUMBERS).length > 0

export function textSignIn(db: Db) {
  return {
    id: "text-sign-in",
    endpoints: {
      startTextSignIn: createAuthEndpoint(
        "/text-sign-in/start",
        { method: "POST" },
        async (ctx) => {
          if (!textSignInReady()) throw new APIError("NOT_FOUND")
          const started = await startTextSignIn(db)
          return ctx.json({
            id: started.id,
            secret: started.secret,
            code: started.code,
            expiresAt: started.expiresAt.toISOString(),
          })
        }
      ),
      textSignInStatus: createAuthEndpoint(
        "/text-sign-in/status",
        { method: "POST" },
        async (ctx) => {
          const pair = pairOf(ctx.body)
          if (!pair) throw new APIError("BAD_REQUEST")
          const state = await readTextSignIn(db, pair.id, pair.secret)
          return ctx.json(
            state.state === "waiting"
              ? { state: state.state, expiresAt: state.expiresAt.toISOString() }
              : { state: state.state }
          )
        }
      ),
      finishTextSignIn: createAuthEndpoint(
        "/text-sign-in/finish",
        { method: "POST" },
        async (ctx) => {
          const pair = pairOf(ctx.body)
          if (!pair) throw new APIError("BAD_REQUEST")
          const userId = await takeTextSignIn(db, pair.id, pair.secret)
          if (!userId) throw new APIError("BAD_REQUEST")
          const user = await ctx.context.internalAdapter.findUserById(userId)
          if (!user) throw new APIError("BAD_REQUEST")
          const session = await ctx.context.internalAdapter.createSession(
            user.id
          )
          await setSessionCookie(ctx, { session, user })
          return ctx.json({ ok: true })
        }
      ),
    },
    // A code is six digits: a page asking for many would make a stray guess likelier, so a visitor gets a few a minute.
    rateLimit: [
      {
        pathMatcher: (path: string) => path === "/text-sign-in/start",
        window: 60,
        max: 5,
      },
      {
        pathMatcher: (path: string) => path === "/text-sign-in/status",
        window: 60,
        max: 40,
      },
    ],
  } satisfies BetterAuthPlugin
}
