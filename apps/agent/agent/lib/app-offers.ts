import {
  getDb,
  INTEGRATION_SERVICES,
  type IntegrationService,
  listIntegrations,
} from "@eve-super-agent/db"

import { sealingKey } from "./channels/people"
import { appsOffHere } from "./connections"
import { workspaceToolCaller } from "./knowledge"
import { privateCaller } from "./person-context"

type Ctx = Parameters<typeof privateCaller>[0] &
  Parameters<typeof appsOffHere>[0] &
  Parameters<typeof workspaceToolCaller>[0]

/** A conversation on the web chat: the channels set `attributes.channel`, the web does not. */
export function onTheWeb(ctx: Parameters<typeof appsOffHere>[0]): boolean {
  return ctx.session.auth.current?.attributes.channel === undefined
}

/**
 * The apps the person could connect and has not (B7), when the conversation is theirs alone on the web, the server
 * can keep tokens and the workspace has the tool on. Empty otherwise: there is nothing to offer.
 */
export async function appsToOffer(
  ctx: Ctx,
  tool: string
): Promise<IntegrationService[]> {
  if (!onTheWeb(ctx) || !privateCaller(ctx) || !sealingKey()) return []
  const caller = await workspaceToolCaller(ctx, tool)
  if (!caller) return []
  const connected = new Set(
    await ctx.memo(
      ["connections", caller.tenantId, caller.userId, ctx.turn?.id ?? null],
      async () =>
        (await listIntegrations(getDb(), caller.tenantId, caller.userId)).map(
          (row) => row.service
        )
    )
  )
  return INTEGRATION_SERVICES.filter((service) => !connected.has(service))
}
