import type { SessionContext } from "eve/context"

/** What the helpers need of a context: the session and its verified caller. Any dynamic or tool context has it. */
type WithCaller = {
  readonly session: { readonly auth: SessionContext["session"]["auth"] }
}

/** The verified tenant caller of a turn: who they are and which workspace they act in. */
export type TenantCaller = { tenantId: string; userId: string; role: string }

/**
 * The tenant of this turn, or null when the caller is not a signed-in person of a workspace (the local development
 * stand-in, a service token). It comes only from route auth (`app-auth.ts`), never from a prompt, a tool argument or
 * anything a model or a remote API returned.
 */
export function tenantCaller(ctx: WithCaller): TenantCaller | null {
  const caller = ctx.session.auth.current
  const tenantId = caller?.attributes.tenantId
  if (
    caller?.principalType !== "user" ||
    typeof tenantId !== "string" ||
    !tenantId
  )
    return null
  const role = caller.attributes.role
  return {
    tenantId,
    userId: caller.principalId,
    role: typeof role === "string" ? role : "member",
  }
}

/** Like `tenantCaller`, for a tool or connection that reaches tenant data: no tenant, no call (fail closed). */
export function requireTenantCaller(ctx: WithCaller): TenantCaller {
  const caller = tenantCaller(ctx)
  if (!caller) throw new Error("An authenticated workspace member is required.")
  return caller
}
