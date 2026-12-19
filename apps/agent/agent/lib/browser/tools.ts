import { browserEngine } from "./engine"
import { moduleOn } from "../capabilities"
import { privateCaller } from "../person-context"
import { workspaceToolCaller } from "../knowledge"
import type { TenantCaller } from "../tenant"

type Ctx = Parameters<typeof privateCaller>[0] &
  Parameters<typeof workspaceToolCaller>[0] &
  Parameters<typeof moduleOn>[0]

/**
 * The caller a browser tool works for: a browser is set up, the workspace turned the Browser module on (H2), the
 * conversation is the person's own (a browser holds their sign-ins), and the workspace has the tool on. Null leaves
 * the tool out.
 */
export async function browserCaller(
  ctx: Ctx,
  tool: string
): Promise<TenantCaller | null> {
  if (!browserEngine() || !privateCaller(ctx)) return null
  if (!(await moduleOn(ctx, "browser"))) return null
  return workspaceToolCaller(ctx, tool)
}

/** The channel the chat came from, for the run (E13): the web unless a channel says otherwise. */
export function channelOf(ctx: {
  session: { auth: { current: { attributes: Record<string, unknown> } | null } }
}): string {
  const channel = ctx.session.auth.current?.attributes.channel
  return typeof channel === "string" ? channel : "web"
}

/** A failure the model can tell the person, in words. */
export function browserFailure(error: unknown) {
  if (!(error instanceof Error && error.name === "BrowserUnavailable"))
    console.error("[browser]", error)
  const message =
    error instanceof Error && error.name === "BrowserUnavailable"
      ? error.message
      : error instanceof Error && /timeout/i.test(error.message)
        ? "The page took too long to answer."
        : "The browser could not do that."
  return { ok: false as const, error: message }
}
