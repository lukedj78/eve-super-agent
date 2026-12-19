import { createSign } from "node:crypto"

import { getDb, workspaceChannelExternalId } from "@eve-super-agent/db"

import { isMergeRequest, MERGE_REFUSAL } from "./no-merge"

// Eve's GitHub App, for the coding work (E4): the installation a workspace made from H7 (channels) gives Eve a token for
// its repositories. Each token is asked for one repository and the permissions the work needs, lasts an hour, and is
// cached until a few minutes before it expires. The keys are the same as the GitHub channel's (GITHUB_APP_ID,
// GITHUB_APP_PRIVATE_KEY); GITHUB_API_BASE_URL points the calls at a stand-in in the tests.

const API = () =>
  (process.env.GITHUB_API_BASE_URL?.trim() || "https://api.github.com").replace(
    /\/$/,
    ""
  )

/** Whether the deployment has its GitHub App's keys. */
export function githubAppConfigured(env = process.env): boolean {
  return Boolean(
    env.GITHUB_APP_ID?.trim() && env.GITHUB_APP_PRIVATE_KEY?.trim()
  )
}

/** The installation of the workspace's GitHub App, or null when it has none connected (H7). */
export async function workspaceInstallation(
  organizationId: string
): Promise<number | null> {
  if (!process.env.DATABASE_URL) return null
  const id = await workspaceChannelExternalId(getDb(), organizationId, "github")
  const number = Number(id)
  return Number.isSafeInteger(number) && number > 0 ? number : null
}

const base64url = (value: Buffer | string) =>
  Buffer.from(value).toString("base64url")

/** The App's own token: a JWT signed with its private key, for ten minutes. */
function appJwt(now = Math.floor(Date.now() / 1000)): string {
  const key = String(process.env.GITHUB_APP_PRIVATE_KEY).replace(/\\n/g, "\n")
  const head = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))
  const body = base64url(
    JSON.stringify({
      iat: now - 60,
      exp: now + 9 * 60,
      iss: String(process.env.GITHUB_APP_ID).trim(),
    })
  )
  const signer = createSign("RSA-SHA256")
  signer.update(`${head}.${body}`)
  return `${head}.${body}.${base64url(signer.sign(key))}`
}

export class GitHubError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
    this.name = "GitHubError"
  }
}

const tokens = new Map<string, { token: string; until: number }>()

/** A token of the installation for one repository (owner/name), able to push and open pull requests. */
export async function repoToken(
  installationId: number,
  repo: string
): Promise<string> {
  const key = `${installationId}:${repo}`
  const cached = tokens.get(key)
  if (cached && cached.until > Date.now()) return cached.token
  const response = await fetch(
    `${API()}/app/installations/${installationId}/access_tokens`,
    {
      method: "POST",
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${appJwt()}`,
        "content-type": "application/json",
        "user-agent": "eve-super-agent",
      },
      body: JSON.stringify({
        repositories: [repo.split("/")[1]],
        permissions: {
          contents: "write",
          pull_requests: "write",
          metadata: "read",
        },
      }),
      signal: AbortSignal.timeout(15_000),
    }
  )
  if (!response.ok)
    throw new GitHubError(
      response.status,
      `GitHub did not give a token for ${repo} (${response.status}).`
    )
  const body = (await response.json()) as { token: string; expires_at: string }
  const until = Date.parse(body.expires_at) - 5 * 60_000
  tokens.set(key, { token: body.token, until })
  return body.token
}

/** One call to GitHub's REST API with a repository's token; the parsed body, or GitHubError. */
export async function github<T>(
  token: string,
  method: "GET" | "POST" | "PATCH" | "PUT",
  path: string,
  body?: Record<string, unknown>
): Promise<T> {
  // C-4: no call of Eve's merges a pull request; a person merges after review.
  if (isMergeRequest(method, path)) throw new GitHubError(403, MERGE_REFUSAL)
  const response = await fetch(`${API()}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "user-agent": "eve-super-agent",
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  })
  const text = await response.text()
  if (!response.ok)
    throw new GitHubError(
      response.status,
      `GitHub answered ${response.status} to ${method} ${path}.`
    )
  return (text ? JSON.parse(text) : null) as T
}

/** Marks a draft pull request ready for review: GitHub has it only in GraphQL. */
export async function markReadyForReview(
  token: string,
  repo: string,
  number: number
): Promise<void> {
  const pull = await github<{ node_id: string; draft?: boolean }>(
    token,
    "GET",
    `/repos/${repo}/pulls/${number}`
  )
  if (!pull.draft) return
  const graphql = API().endsWith("/api/v3")
    ? `${API().slice(0, -3)}graphql`
    : `${API()}/graphql`
  const response = await fetch(graphql, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "user-agent": "eve-super-agent",
    },
    body: JSON.stringify({
      query:
        "mutation($id: ID!) { markPullRequestReadyForReview(input: { pullRequestId: $id }) { pullRequest { isDraft } } }",
      variables: { id: pull.node_id },
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok)
    throw new GitHubError(
      response.status,
      `GitHub did not mark #${number} ready (${response.status}).`
    )
}
