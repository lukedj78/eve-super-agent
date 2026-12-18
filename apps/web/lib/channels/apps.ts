import "server-only"

import { createSign } from "node:crypto"

import type { ChannelKindInstalled } from "@eve-super-agent/db"

// The channels of H7 as apps installed for a whole workspace: where an owner or admin adds Eve's app, how the answer
// becomes what the channel acts with, and the free, read-only call that says it still works and names where it is.
// Slack and Linear use the same OAuth apps as G2, asking for the app's own access instead of a person's; Discord adds
// a bot to a server; GitHub installs a GitHub App. Each is on only when its settings are on the server; nothing here
// runs a model or costs anything.

/** What a check found: where it is installed when the service answered, `rejected` when it refused. */
export type ChannelCheck =
  | {
      outcome: "passed"
      account: string
      /** The service's own id for where it is installed, which the agent's channel finds the workspace by. */
      externalId: string
    }
  | { outcome: "rejected" | "unreachable" }

/** The server settings each channel needs, by name: shown to admins when a channel is not set up. */
export const CHANNEL_SETTINGS: Record<ChannelKindInstalled, string[]> = {
  slack: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"],
  discord: ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET", "DISCORD_BOT_TOKEN"],
  github: ["GITHUB_APP_SLUG", "GITHUB_APP_ID", "GITHUB_APP_PRIVATE_KEY"],
  linear: ["LINEAR_CLIENT_ID", "LINEAR_CLIENT_SECRET"],
}

const env = (name: string) => process.env[name]?.trim() || ""

/** Whether every setting the channel needs is on the server. */
export const channelConfigured = (kind: ChannelKindInstalled) =>
  CHANNEL_SETTINGS[kind].every((name) => env(name))

export const channelCallbackPath = (kind: ChannelKindInstalled) =>
  `/api/channels/${kind}/callback`

/** The page on the service where an admin adds Eve's app. */
export function installUrl(
  kind: ChannelKindInstalled,
  redirectUri: string,
  state: string
): string {
  if (kind === "github") {
    const url = new URL(
      `https://github.com/apps/${encodeURIComponent(env("GITHUB_APP_SLUG"))}/installations/new`
    )
    url.searchParams.set("state", state)
    return url.toString()
  }
  const [authorize, params] = {
    slack: [
      "https://slack.com/oauth/v2/authorize",
      {
        client_id: env("SLACK_CLIENT_ID"),
        scope:
          "app_mentions:read,channels:history,channels:read,chat:write,files:read,groups:history,im:history,im:read,im:write,mpim:history,users:read,users:read.email",
      },
    ],
    discord: [
      "https://discord.com/oauth2/authorize",
      {
        client_id: env("DISCORD_CLIENT_ID"),
        response_type: "code",
        scope: "bot applications.commands",
        // View channels, send messages, read history, add reactions.
        permissions: "68672",
      },
    ],
    linear: [
      "https://linear.app/oauth/authorize",
      {
        client_id: env("LINEAR_CLIENT_ID"),
        response_type: "code",
        scope: "read,write,app:mentionable,app:assignable",
        actor: "app",
        prompt: "consent",
      },
    ],
  }[kind] as [string, Record<string, string>]
  const url = new URL(authorize)
  for (const [key, value] of Object.entries({
    ...params,
    redirect_uri: redirectUri,
    state,
  }))
    url.searchParams.set(key, value)
  return url.toString()
}

/** The service's answer turned into what the channel acts with and where it is; null when it refused. */
export async function completeInstall(
  kind: ChannelKindInstalled,
  query: URLSearchParams,
  redirectUri: string
): Promise<{
  account: string
  externalId: string
  secret: Record<string, string>
} | null> {
  if (kind === "github") {
    const installation = query.get("installation_id") ?? ""
    if (!/^\d+$/.test(installation)) return null
    const check = await checkChannel("github", { installation })
    return check.outcome === "passed"
      ? {
          account: check.account,
          externalId: check.externalId,
          secret: { installation },
        }
      : null
  }
  const code = query.get("code")
  if (!code) return null
  const [token, client, secret] = (
    {
      slack: [
        "https://slack.com/api/oauth.v2.access",
        "SLACK_CLIENT_ID",
        "SLACK_CLIENT_SECRET",
      ],
      discord: [
        "https://discord.com/api/v10/oauth2/token",
        "DISCORD_CLIENT_ID",
        "DISCORD_CLIENT_SECRET",
      ],
      linear: [
        "https://api.linear.app/oauth/token",
        "LINEAR_CLIENT_ID",
        "LINEAR_CLIENT_SECRET",
      ],
    } as Record<string, [string, string, string]>
  )[kind]!
  const response = await fetch(token, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: env(client),
      client_secret: env(secret),
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) return null
  const body = (await response.json()) as Record<string, unknown>
  // Discord: the bot acts with the deployment's own token; the server it joined is what this workspace keeps.
  const stored: Record<string, string> | null =
    kind === "discord"
      ? typeof (body.guild as { id?: unknown } | undefined)?.id === "string"
        ? { guild: (body.guild as { id: string }).id }
        : null
      : typeof body.access_token === "string" &&
          (kind !== "slack" || body.ok === true)
        ? { access: body.access_token }
        : null
  if (!stored) return null
  const check = await checkChannel(kind, stored)
  return check.outcome === "passed"
    ? { account: check.account, externalId: check.externalId, secret: stored }
    : null
}

/** Asks the service, for free and read-only, whether the channel still works and where it is installed. */
export async function checkChannel(
  kind: ChannelKindInstalled,
  secret: Record<string, string>
): Promise<ChannelCheck> {
  try {
    switch (kind) {
      case "slack": {
        const response = await call("https://slack.com/api/auth.test", {
          method: "POST",
          headers: { authorization: `Bearer ${secret.access}` },
        })
        if (!response.ok) return { outcome: "unreachable" }
        const body = (await response.json()) as Record<string, unknown>
        if (body.ok === true)
          return {
            outcome: "passed",
            account: String(body.team ?? ""),
            externalId: String(body.team_id ?? ""),
          }
        return ["invalid_auth", "token_revoked", "account_inactive"].includes(
          String(body.error)
        )
          ? { outcome: "rejected" }
          : { outcome: "unreachable" }
      }
      case "discord": {
        const response = await call(
          `https://discord.com/api/v10/guilds/${encodeURIComponent(secret.guild ?? "")}`,
          { headers: { authorization: `Bot ${env("DISCORD_BOT_TOKEN")}` } }
        )
        return answer(response, (body) => [
          String(body.name ?? ""),
          String(body.id ?? ""),
        ])
      }
      case "linear": {
        const response = await call("https://api.linear.app/graphql", {
          method: "POST",
          headers: {
            authorization: `Bearer ${secret.access}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({ query: "{ organization { id name } }" }),
        })
        return answer(response, (body) => {
          const organization = (
            body.data as
              { organization?: { id?: unknown; name?: unknown } } | undefined
          )?.organization
          return [
            String(organization?.name ?? ""),
            String(organization?.id ?? ""),
          ]
        })
      }
      case "github": {
        const jwt = appJwt()
        if (!jwt) return { outcome: "unreachable" }
        const response = await call(
          `https://api.github.com/app/installations/${encodeURIComponent(secret.installation ?? "")}`,
          {
            headers: {
              authorization: `Bearer ${jwt}`,
              accept: "application/vnd.github+json",
            },
          }
        )
        return answer(response, (body) => [
          String(
            (body.account as { login?: unknown } | undefined)?.login ?? ""
          ),
          String(body.id ?? ""),
        ])
      }
    }
  } catch {
    return { outcome: "unreachable" }
  }
}

/** Best effort: tells the service to forget the channel when an admin removes it. */
export async function uninstallChannel(
  kind: ChannelKindInstalled,
  secret: Record<string, string>
): Promise<void> {
  try {
    if (kind === "slack" && secret.access)
      await call("https://slack.com/api/auth.revoke", {
        method: "POST",
        headers: { authorization: `Bearer ${secret.access}` },
      })
    if (kind === "linear" && secret.access)
      await call("https://api.linear.app/oauth/revoke", {
        method: "POST",
        headers: { authorization: `Bearer ${secret.access}` },
      })
    if (kind === "discord" && secret.guild)
      await call(
        `https://discord.com/api/v10/users/@me/guilds/${encodeURIComponent(secret.guild)}`,
        {
          method: "DELETE",
          headers: { authorization: `Bot ${env("DISCORD_BOT_TOKEN")}` },
        }
      )
    if (kind === "github" && secret.installation) {
      const jwt = appJwt()
      if (jwt)
        await call(
          `https://api.github.com/app/installations/${encodeURIComponent(secret.installation)}`,
          {
            method: "DELETE",
            headers: {
              authorization: `Bearer ${jwt}`,
              accept: "application/vnd.github+json",
            },
          }
        )
    }
  } catch {
    // The channel is gone here either way; the service may keep it until someone removes it there.
  }
}

const call = (url: string, init: RequestInit) =>
  fetch(url, {
    ...init,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  })

async function answer(
  response: Response,
  /** Where it is installed, in words and as the service's id. */
  place: (body: Record<string, unknown>) => [string, string]
): Promise<ChannelCheck> {
  if (
    response.status === 401 ||
    response.status === 403 ||
    response.status === 404
  )
    return { outcome: "rejected" }
  if (!response.ok) return { outcome: "unreachable" }
  const [account, externalId] = place(
    (await response.json()) as Record<string, unknown>
  )
  return { outcome: "passed", account, externalId }
}

/** The GitHub App's own token: a JWT signed with its private key, good for nine minutes. */
function appJwt(now: number = Date.now()): string | null {
  const id = env("GITHUB_APP_ID")
  const key = env("GITHUB_APP_PRIVATE_KEY").replace(/\\n/g, "\n")
  if (!id || !key) return null
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url")
  const seconds = Math.floor(now / 1000)
  const head = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iat: seconds - 60, exp: seconds + 540, iss: id })}`
  try {
    const signature = createSign("RSA-SHA256").update(head).sign(key)
    return `${head}.${signature.toString("base64url")}`
  } catch {
    return null
  }
}
