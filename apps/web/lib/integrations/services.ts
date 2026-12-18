import "server-only"

import type { IntegrationService, IntegrationTokens } from "@eve-super-agent/db"

// The services of G2 as OAuth apps: where a person grants Eve access, where the code becomes tokens, and the free,
// read-only call that says the tokens work and names the account. Each service is on only when its app's client id
// and secret are set on the server (`GOOGLE_CLIENT_ID`, `GITHUB_CLIENT_ID`, … see .env.example); nothing here runs a
// model or costs anything.

type Client = { id: string; secret: string }

type ServiceApp = {
  /** The env prefix of the OAuth app: GOOGLE serves Gmail, Calendar and Contacts. */
  app: "GOOGLE" | "GITHUB" | "SLACK" | "LINEAR" | "NOTION"
  authorize: string
  token: string
  /** The query that asks for access, besides client id, redirect and state. */
  params: Record<string, string>
  /** How the code becomes tokens: a form with the secret, or Notion's JSON with basic auth. */
  exchange: "form" | "notion"
  /** Reads the tokens from the token answer; Slack's user token sits under `authed_user`. */
  read: (body: Record<string, unknown>) => IntegrationTokens | null
  /** The free call that proves the tokens and names the account. */
  whoami: (access: string) => Promise<Check>
  /** Best effort: tells the service to drop the tokens when the person disconnects. */
  revoke?: (tokens: IntegrationTokens, client: Client) => Promise<void>
}

/** What a check found: the account when the service answered, `rejected` when it refused the tokens. */
export type Check =
  | { outcome: "passed"; account: string }
  | { outcome: "rejected" | "unreachable" }

const GOOGLE = {
  app: "GOOGLE" as const,
  authorize: "https://accounts.google.com/o/oauth2/v2/auth",
  token: "https://oauth2.googleapis.com/token",
  exchange: "form" as const,
  read: standardTokens,
  revoke: async (tokens: IntegrationTokens) => {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: tokens.refresh ?? tokens.access }),
      signal: AbortSignal.timeout(8000),
    })
  },
}

const googleParams = (scope: string) => ({
  response_type: "code",
  scope: `openid email ${scope}`,
  access_type: "offline",
  prompt: "consent",
  include_granted_scopes: "true",
})

export const SERVICES: Record<IntegrationService, ServiceApp> = {
  gmail: {
    ...GOOGLE,
    params: googleParams("https://www.googleapis.com/auth/gmail.modify"),
    whoami: (access) =>
      check(
        "https://gmail.googleapis.com/gmail/v1/users/me/profile",
        { authorization: `Bearer ${access}` },
        (body) => text(body.emailAddress)
      ),
  },
  calendar: {
    ...GOOGLE,
    params: googleParams("https://www.googleapis.com/auth/calendar.events"),
    whoami: (access) =>
      check(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=1",
        { authorization: `Bearer ${access}` },
        (body) => text(body.summary)
      ),
  },
  contacts: {
    ...GOOGLE,
    params: googleParams("https://www.googleapis.com/auth/contacts.readonly"),
    whoami: (access) =>
      check(
        "https://openidconnect.googleapis.com/v1/userinfo",
        { authorization: `Bearer ${access}` },
        (body) => text(body.email)
      ),
  },
  github: {
    app: "GITHUB",
    authorize: "https://github.com/login/oauth/authorize",
    token: "https://github.com/login/oauth/access_token",
    params: { scope: "repo read:user", allow_signup: "false" },
    exchange: "form",
    read: standardTokens,
    whoami: (access) =>
      check(
        "https://api.github.com/user",
        {
          authorization: `Bearer ${access}`,
          accept: "application/vnd.github+json",
        },
        (body) => text(body.login)
      ),
    revoke: async (tokens, client) => {
      await fetch(`https://api.github.com/applications/${client.id}/token`, {
        method: "DELETE",
        headers: {
          authorization: `Basic ${btoa(`${client.id}:${client.secret}`)}`,
          accept: "application/vnd.github+json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ access_token: tokens.access }),
        signal: AbortSignal.timeout(8000),
      })
    },
  },
  slack: {
    app: "SLACK",
    authorize: "https://slack.com/oauth/v2/authorize",
    token: "https://slack.com/api/oauth.v2.access",
    params: {
      user_scope:
        "channels:history,channels:read,chat:write,im:history,im:read,users:read",
    },
    exchange: "form",
    read: (body) => {
      const user = body.authed_user as Record<string, unknown> | undefined
      return body.ok === true && user && typeof user.access_token === "string"
        ? standardTokens(user)
        : null
    },
    whoami: async (access) => {
      try {
        const response = await fetch("https://slack.com/api/auth.test", {
          method: "POST",
          headers: { authorization: `Bearer ${access}` },
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        })
        if (!response.ok) return { outcome: "unreachable" }
        const body = (await response.json()) as Record<string, unknown>
        if (body.ok === true)
          return { outcome: "passed", account: text(body.team) }
        return [
          "invalid_auth",
          "token_revoked",
          "account_inactive",
          "not_authed",
        ].includes(String(body.error))
          ? { outcome: "rejected" }
          : { outcome: "unreachable" }
      } catch {
        return { outcome: "unreachable" }
      }
    },
    revoke: async (tokens) => {
      await fetch("https://slack.com/api/auth.revoke", {
        method: "POST",
        headers: { authorization: `Bearer ${tokens.access}` },
        signal: AbortSignal.timeout(8000),
      })
    },
  },
  linear: {
    app: "LINEAR",
    authorize: "https://linear.app/oauth/authorize",
    token: "https://api.linear.app/oauth/token",
    params: { response_type: "code", scope: "read,write", prompt: "consent" },
    exchange: "form",
    read: standardTokens,
    whoami: (access) =>
      check(
        "https://api.linear.app/graphql",
        {
          authorization: `Bearer ${access}`,
          "content-type": "application/json",
        },
        (body) => {
          const data = body.data as
            { viewer?: { organization?: { name?: unknown } } } | undefined
          return text(data?.viewer?.organization?.name)
        },
        JSON.stringify({ query: "{ viewer { organization { name } } }" })
      ),
    revoke: async (tokens) => {
      await fetch("https://api.linear.app/oauth/revoke", {
        method: "POST",
        headers: { authorization: `Bearer ${tokens.access}` },
        signal: AbortSignal.timeout(8000),
      })
    },
  },
  notion: {
    app: "NOTION",
    authorize: "https://api.notion.com/v1/oauth/authorize",
    token: "https://api.notion.com/v1/oauth/token",
    params: { response_type: "code", owner: "user" },
    exchange: "notion",
    read: standardTokens,
    whoami: (access) =>
      check(
        "https://api.notion.com/v1/users/me",
        { authorization: `Bearer ${access}`, "notion-version": "2022-06-28" },
        (body) => {
          const bot = body.bot as { workspace_name?: unknown } | undefined
          return text(bot?.workspace_name)
        }
      ),
  },
}

function text(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function standardTokens(
  body: Record<string, unknown>
): IntegrationTokens | null {
  if (typeof body.access_token !== "string" || !body.access_token) return null
  const expiresIn = Number(body.expires_in)
  return {
    access: body.access_token,
    ...(typeof body.refresh_token === "string"
      ? { refresh: body.refresh_token }
      : {}),
    ...(Number.isFinite(expiresIn) && expiresIn > 0
      ? { expiresAt: Date.now() + expiresIn * 1000 }
      : {}),
  }
}

async function check(
  url: string,
  headers: Record<string, string>,
  account: (body: Record<string, unknown>) => string,
  body?: string
): Promise<Check> {
  try {
    const response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 401 || response.status === 403)
      return { outcome: "rejected" }
    if (!response.ok) return { outcome: "unreachable" }
    return {
      outcome: "passed",
      account: account((await response.json()) as Record<string, unknown>),
    }
  } catch {
    return { outcome: "unreachable" }
  }
}

/** The OAuth app of a service, when its client id and secret are set on the server. */
export function clientOf(service: IntegrationService): Client | null {
  const app = SERVICES[service].app
  const id = process.env[`${app}_CLIENT_ID`]
  const secret = process.env[`${app}_CLIENT_SECRET`]
  return id && secret ? { id, secret } : null
}

/** The app's own address, where a service sends the person back. */
export function appOrigin(request: Request): string {
  return (
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : new URL(request.url).origin)
  ).replace(/\/$/, "")
}

/** The cookie that holds the OAuth state while the person is on the service's page. */
export const STATE_COOKIE = "eve_integration_state"

export const callbackPath = (service: IntegrationService) =>
  `/api/integrations/${service}/callback`

/** The page on the service where the person says yes. */
export function authorizeUrl(
  service: IntegrationService,
  client: Client,
  redirectUri: string,
  state: string
): string {
  const app = SERVICES[service]
  const url = new URL(app.authorize)
  for (const [key, value] of Object.entries({
    ...app.params,
    client_id: client.id,
    redirect_uri: redirectUri,
    state,
  }))
    url.searchParams.set(key, value)
  return url.toString()
}

/** Turns the code the service sent back into tokens; null when the service refused. */
export async function exchangeCode(
  service: IntegrationService,
  client: Client,
  redirectUri: string,
  code: string
): Promise<IntegrationTokens | null> {
  const app = SERVICES[service]
  const response =
    app.exchange === "notion"
      ? await fetch(app.token, {
          method: "POST",
          headers: {
            authorization: `Basic ${btoa(`${client.id}:${client.secret}`)}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri,
          }),
          signal: AbortSignal.timeout(10_000),
        })
      : await fetch(app.token, {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            accept: "application/json",
          },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri,
            client_id: client.id,
            client_secret: client.secret,
          }),
          signal: AbortSignal.timeout(10_000),
        })
  if (!response.ok) return null
  return app.read((await response.json()) as Record<string, unknown>)
}

/**
 * Fresh tokens: the same ones while the access token has more than a minute left, else a refresh. `rejected` when the
 * service refused the refresh token, null when it could not be reached.
 */
export async function freshTokens(
  service: IntegrationService,
  tokens: IntegrationTokens
): Promise<IntegrationTokens | "rejected" | null> {
  if (!tokens.expiresAt || tokens.expiresAt > Date.now() + 60_000) return tokens
  const client = clientOf(service)
  if (!tokens.refresh || !client) return "rejected"
  try {
    const response = await fetch(SERVICES[service].token, {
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
    })
    if (response.status === 400 || response.status === 401) return "rejected"
    if (!response.ok) return null
    const next = standardTokens(
      (await response.json()) as Record<string, unknown>
    )
    return next ? { ...next, refresh: next.refresh ?? tokens.refresh } : null
  } catch {
    return null
  }
}
