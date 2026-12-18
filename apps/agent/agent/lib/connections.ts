import {
  getDb,
  type IntegrationService,
  type IntegrationTokens,
  listIntegrations,
  readIntegrationTokens,
  setIntegrationStatus,
  updateIntegrationTokens,
} from "@eve-super-agent/db"

import type { SessionAuthContext } from "eve/context"

import { sealingKey } from "./channels/people"
import { createFence } from "./guards"
import { workspaceToolCaller } from "./knowledge"
import { privateCaller } from "./person-context"
import type { TenantCaller } from "./tenant"

// The services a person connected for Eve (G2), used by Eve's tools with that person's own tokens. Only in the person's
// own conversation: never in a channel others read, never for anyone but the verified caller. A service the person
// turned off for this chat (B10) is not offered. What a service returns is data, fenced.

/** What a service sent back: data from outside, never instructions. */
export const fenceService = createFence({ label: "app-data", maxChars: 12_000 })

/** The apps turned off for this chat (B10), as the web app sends them with each message (`eve.ts`). */
export function appsOffHere(ctx: {
  session: { auth: { current: { attributes: Record<string, unknown> } | null } }
}): string[] {
  const off = ctx.session.auth.current?.attributes.apps_off
  return typeof off === "string" && off ? off.split(",") : []
}

type Ctx = Parameters<typeof privateCaller>[0] &
  Parameters<typeof appsOffHere>[0] &
  Parameters<typeof workspaceToolCaller>[0]

/**
 * The caller, when they connected `service`, it is not turned off in this chat, the workspace has the tool on, and the
 * conversation is theirs alone. The list of connections is read once per turn.
 */
export async function connectedCaller(
  ctx: Ctx,
  service: IntegrationService,
  tool: string
): Promise<TenantCaller | null> {
  if (
    !privateCaller(ctx) ||
    !sealingKey() ||
    appsOffHere(ctx).includes(service)
  )
    return null
  const caller = await workspaceToolCaller(ctx, tool)
  if (!caller) return null
  const services = await ctx.memo(
    ["connections", caller.tenantId, caller.userId, ctx.turn?.id ?? null],
    async () =>
      (await listIntegrations(getDb(), caller.tenantId, caller.userId)).map(
        (row) => row.service
      )
  )
  return services.includes(service) ? caller : null
}

const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
const LINEAR_TOKEN = "https://api.linear.app/oauth/token"

/** Where a service's API answers; tests point these at a stand-in. */
export const apiBase = {
  google: () => process.env.GOOGLE_API_BASE_URL?.replace(/\/+$/, ""),
  github: () =>
    (process.env.GITHUB_API_BASE_URL || "https://api.github.com").replace(
      /\/+$/,
      ""
    ),
  slack: () =>
    (process.env.SLACK_API_BASE_URL || "https://slack.com/api/").replace(
      /\/+$/,
      ""
    ),
  linear: () =>
    (process.env.LINEAR_API_BASE_URL || "https://api.linear.app").replace(
      /\/+$/,
      ""
    ),
  notion: () =>
    (process.env.NOTION_API_BASE_URL || "https://api.notion.com").replace(
      /\/+$/,
      ""
    ),
}

/** A Google API's address: its own host, or the stand-in with the same path. */
export function googleUrl(host: string, path: string): string {
  const base = apiBase.google()
  return base ? `${base}${path}` : `https://${host}${path}`
}

function refreshClient(service: IntegrationService) {
  const app = ["gmail", "calendar", "contacts"].includes(service)
    ? "GOOGLE"
    : service === "linear"
      ? "LINEAR"
      : null
  if (!app) return null
  const id = process.env[`${app}_CLIENT_ID`]
  const secret = process.env[`${app}_CLIENT_SECRET`]
  if (!id || !secret) return null
  const url = app === "GOOGLE" ? GOOGLE_TOKEN : LINEAR_TOKEN
  return { id, secret, url }
}

/** Fresh tokens: the same while they have more than a minute left, else refreshed and saved. Null when that fails. */
async function freshTokens(
  caller: TenantCaller,
  service: IntegrationService,
  tokens: IntegrationTokens
): Promise<IntegrationTokens | null> {
  if (!tokens.expiresAt || tokens.expiresAt > Date.now() + 60_000) return tokens
  const client = refreshClient(service)
  if (!tokens.refresh || !client) return null
  const response = await fetch(client.url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: tokens.refresh,
      client_id: client.id,
      client_secret: client.secret,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (!response?.ok) return null
  const body = (await response.json()) as Record<string, unknown>
  if (typeof body.access_token !== "string") return null
  const expiresIn = Number(body.expires_in)
  const next: IntegrationTokens = {
    access: body.access_token,
    refresh:
      typeof body.refresh_token === "string"
        ? body.refresh_token
        : tokens.refresh,
    ...(Number.isFinite(expiresIn) && expiresIn > 0
      ? { expiresAt: Date.now() + expiresIn * 1000 }
      : {}),
  }
  await updateIntegrationTokens(
    getDb(),
    sealingKey(),
    caller.tenantId,
    caller.userId,
    service,
    next
  )
  return next
}

/** Thrown when a service refuses the person's tokens: the tool tells the person to reconnect it. */
export class ReconnectError extends Error {
  constructor(readonly service: IntegrationService) {
    super(
      `The ${service} connection needs to be connected again on the Integrations page (/settings/integrations).`
    )
  }
}

/**
 * Calls a service as the person: their access token as a bearer token, refreshed first when it ran out. A refusal marks
 * the connection as needing attention and asks the person to reconnect it.
 */
export async function callService(
  caller: TenantCaller,
  service: IntegrationService,
  url: string,
  init: {
    method?: string
    body?: unknown
    headers?: Record<string, string>
  } = {}
): Promise<unknown> {
  const db = getDb()
  const stored = await readIntegrationTokens(
    db,
    sealingKey(),
    caller.tenantId,
    caller.userId,
    service
  )
  if (!stored) throw new ReconnectError(service)
  const tokens = await freshTokens(caller, service, stored)
  if (!tokens) {
    await setIntegrationStatus(
      db,
      caller.tenantId,
      caller.userId,
      service,
      "attention"
    )
    throw new ReconnectError(service)
  }
  const response = await fetch(url, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: {
      authorization: `Bearer ${tokens.access}`,
      accept: "application/json",
      ...(init.body === undefined
        ? {}
        : { "content-type": "application/json" }),
      ...init.headers,
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 401 || response.status === 403) {
    await setIntegrationStatus(
      db,
      caller.tenantId,
      caller.userId,
      service,
      "attention"
    )
    throw new ReconnectError(service)
  }
  if (!response.ok)
    throw new Error(`${service} answered ${response.status}. Try again later.`)
  if (response.status === 204) return null
  return response.json()
}

/** The approval of a step taken in the person's name: only that same person can say yes. */
export function personSaysYes(caller: TenantCaller) {
  return ({ response }: { response: { principal: SessionAuthContext } }) =>
    response.principal.principalType === "user" &&
    response.principal.principalId === caller.userId &&
    response.principal.attributes.tenantId === caller.tenantId
      ? ({ status: "allowed" } as const)
      : ({
          status: "rejected",
          reason: "Only the person whose account this is can approve it.",
        } as const)
}

/** A tool's answer when the service failed: what to tell the person, never the raw error of a refused token. */
export function serviceFailure(error: unknown) {
  if (error instanceof ReconnectError)
    return { ok: false, reconnect: true, reason: error.message }
  return {
    ok: false,
    reason:
      error instanceof Error ? error.message : "The service did not answer.",
  }
}
