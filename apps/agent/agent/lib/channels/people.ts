import {
  approveTextSignIn,
  type ChannelKindInstalled,
  confirmPhoneByText,
  type PhoneConfirmation,
  type ChannelMember,
  findChannelMember,
  findChannelWorkspace,
  findIntegrationMember,
  findTextsMember,
  getDb,
  readWorkspaceChannelSecret,
  type TextSignInApproval,
} from "@eve-super-agent/db"
import type { SessionAuthContext } from "eve/context"

import { accessHere } from "../access"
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
 * The auth of a member writing on a channel, or null when nobody of the workspace is found: by the email the service
 * holds for them, or by the account they connected themselves (G2) when the service gives no email. `via` keeps where
 * the message came from (the channel, its ids), so a tool can tell, but the identity is the member's own.
 */
export async function memberAuth(input: {
  channel: string
  organizationId: string
  email?: string | undefined
  account?: { service: string; name: string | undefined }
  via?: Record<string, string>
}): Promise<SessionAuthContext | null> {
  if (!ready()) return null
  let person: ChannelMember | null = null
  if (input.email)
    person = await findChannelMember(getDb(), input.organizationId, input.email)
  if (!person && input.account?.name)
    person = await findIntegrationMember(
      getDb(),
      input.organizationId,
      input.account.service,
      input.account.name
    )
  if (!person) return null
  // H8: the channel must answer this person, and their level must not be none.
  const access = await accessHere(input.organizationId, input.channel, person)
  if (!access) return null
  return personAuth(input.channel, input.organizationId, person, {
    ...input.via,
    access,
  })
}

/**
 * The same identity as the web app's (app-auth.ts), so the person opens this conversation on the web too: Open in Eve
 * leads to the same session and the same waiting request.
 */
export function personAuth(
  channel: string,
  organizationId: string,
  person: { userId: string; role: string },
  via: Record<string, string> | undefined
): SessionAuthContext {
  return {
    authenticator: "app",
    issuer: "eve-super-agent",
    principalId: person.userId,
    principalType: "user",
    subject: workspaceSubject(organizationId, person.userId),
    attributes: {
      ...via,
      tenantId: organizationId,
      role: person.role,
      channel,
    },
  }
}

/**
 * The auth of a person texting their own agent number (I4), or null: the number must be theirs with texts on (G6), and
 * the text must come from the phone they saved in their context (G3) and proved with a code. Their time zone rides along for the times Eve
 * writes back.
 */
export async function textsAuth(
  to: string | undefined,
  from: string
): Promise<SessionAuthContext | null> {
  if (!to || !ready()) return null
  const person = await findTextsMember(getDb(), to, from)
  if (!person) return null
  const access = await accessHere(person.organizationId, "texts", person)
  if (!access) return null
  return personAuth("texts", person.organizationId, person, {
    ...(person.timezone ? { timezone: person.timezone } : {}),
    access,
  })
}

/**
 * A text that may prove the sender's phone (T6 defect, M-14): the code the person got on the agent number page (G6),
 * sent from the phone saved in their context to their own number. Null for anyone else.
 */
export async function phoneProof(
  to: string | undefined,
  from: string,
  body: string
): Promise<PhoneConfirmation | null> {
  if (!to || !ready()) return null
  return confirmPhoneByText(getDb(), to, from, body)
}

/**
 * A text that may sign the sender in on the web (A4): "SIGN IN 482913" from the proved phone to their own number, with
 * the code a browser is showing. Null for any other text, which goes on to Eve as usual.
 */
export async function textSignIn(
  to: string | undefined,
  from: string,
  body: string
): Promise<TextSignInApproval | null> {
  if (!to || !ready()) return null
  return approveTextSignIn(getDb(), to, from, body)
}

/**
 * The auth of the workspace itself, for work a channel starts with no member behind it (a pull request opened by a
 * collaborator who has no account in Eve). It reaches the workspace's settings and nothing a person owns: tools that
 * need a member refuse it, since `tenantCaller` takes only a person.
 */
export function workspaceAuth(input: {
  channel: string
  organizationId: string
  who: string
  via?: Record<string, string>
}): SessionAuthContext {
  return {
    authenticator: `channel:${input.channel}`,
    issuer: "eve-super-agent",
    principalId: `${input.channel}:${input.who}`,
    principalType: "service",
    subject: `workspace:${input.organizationId}:${input.channel}:${input.who}`,
    attributes: {
      ...input.via,
      tenantId: input.organizationId,
      channel: input.channel,
    },
  }
}
