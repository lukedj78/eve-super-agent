import type { TenantCaller } from "./tenant"
import { apiBase, callService, ReconnectError } from "./connections"

// Slack as the person who connected it (G2): their own user token, so Eve sees only the channels they are in and
// writes as them. Slack answers 200 with `ok: false`; a refused token asks the person to reconnect.

const REFUSED = new Set([
  "invalid_auth",
  "not_authed",
  "token_revoked",
  "token_expired",
  "account_inactive",
])

export async function slackAsPerson(
  caller: TenantCaller,
  method: string,
  params: Record<string, string> = {},
  body?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const query = Object.keys(params).length
    ? `?${new URLSearchParams(params)}`
    : ""
  const answer = (await callService(
    caller,
    "slack",
    `${apiBase.slack()}/${method}${query}`,
    body ? { body } : {}
  )) as Record<string, unknown>
  if (answer.ok === true) return answer
  const error = String(answer.error ?? "unknown_error")
  if (REFUSED.has(error)) throw new ReconnectError("slack")
  throw new Error(`Slack said ${error}.`)
}

/** A channel the person is in, by name (with or without #) or id. */
export async function findSlackChannel(
  caller: TenantCaller,
  wanted: string
): Promise<{ id: string; name: string } | null> {
  const name = wanted.trim().replace(/^#/, "").toLowerCase()
  let cursor = ""
  for (let page = 0; page < 5; page += 1) {
    const list = await slackAsPerson(caller, "users.conversations", {
      types: "public_channel",
      exclude_archived: "true",
      limit: "200",
      ...(cursor ? { cursor } : {}),
    })
    const channels = (list.channels ?? []) as { id?: string; name?: string }[]
    const found = channels.find(
      (channel) => channel.id === wanted.trim() || channel.name === name
    )
    if (found?.id) return { id: found.id, name: found.name ?? name }
    cursor = String(
      (list.response_metadata as { next_cursor?: string } | undefined)
        ?.next_cursor ?? ""
    )
    if (!cursor) break
  }
  return null
}
