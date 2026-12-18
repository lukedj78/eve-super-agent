import {
  type ChannelKindInstalled,
  findChannelMember,
  findChannelWorkspace,
  getDb,
  readWorkspaceChannelSecret,
} from "@eve-super-agent/db"
import type { SessionAuthContext } from "eve/context"

import { workspaceSubject } from "../app-auth"

// Who a message on a channel comes from (area I). A channel installed for a workspace (H7) is found by the service's
// own id for where it is installed; the person is found among that workspace's members by the email the service holds
// for them. Only then does Eve answer, as that person in that workspace: the same principal, subject and tenant as in
// the web app, so every tool, memory and approval reads the caller the same way whatever the channel. Anyone else
// (someone outside the workspace, a guest of a shared channel, a bot) gets nothing.

/** The deployment's key for what channels act with, as the web app reads it. */
export const sealingKey = () =>
  process.env.EVE_SECRETS_KEY || process.env.BETTER_AUTH_SECRET || ""

const ready = () => Boolean(process.env.DATABASE_URL && sealingKey())

/** The workspace a channel's event belongs to, when that channel is installed and still connected there. */
export async function channelWorkspace(
  kind: ChannelKindInstalled,
  externalId: string | undefined
): Promise<string | null> {
  if (!externalId || !ready()) return null
  const found = await findChannelWorkspace(getDb(), kind, externalId)
  return found?.status === "connected" ? found.organizationId : null
}

/** What the channel acts with in that workspace (a bot token), opened with the deployment's key. */
export async function channelSecret(
  kind: ChannelKindInstalled,
  organizationId: string
): Promise<Record<string, string> | null> {
  if (!ready()) return null
  return readWorkspaceChannelSecret(getDb(), sealingKey(), organizationId, kind)
}

/**
 * The auth of a member writing on a channel, or null when the email is no member's. `via` keeps where the message
 * came from (the channel, its ids), so a tool can tell, but the identity is the member's own.
 */
export async function memberAuth(input: {
  channel: string
  organizationId: string
  email: string | undefined
  via?: Record<string, string>
}): Promise<SessionAuthContext | null> {
  if (!input.email || !ready()) return null
  const person = await findChannelMember(
    getDb(),
    input.organizationId,
    input.email
  )
  if (!person) return null
  return {
    authenticator: `channel:${input.channel}`,
    issuer: "eve-super-agent",
    principalId: person.userId,
    principalType: "user",
    subject: workspaceSubject(input.organizationId, person.userId),
    attributes: {
      ...input.via,
      tenantId: input.organizationId,
      role: person.role,
      channel: input.channel,
    },
  }
}
