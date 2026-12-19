import { and, eq, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member, user } from "./schema/auth.ts"
import { workspaceChannel } from "./schema/channels.ts"
import { integration } from "./schema/integrations.ts"
import { openSecret, sealSecret } from "./secrets.ts"

// Workspace channels (H7): Eve's app installed in a Slack workspace, a Discord server, a GitHub account or a Linear
// workspace, one of each per workspace. What the channel acts with is sealed for the workspace and the kind; a page
// gets only where it is installed, by whom, when, and whether the service still answers.

export const CHANNEL_KINDS = ["slack", "discord", "github", "linear"] as const
export type ChannelKindInstalled = (typeof CHANNEL_KINDS)[number]

export const isInstalledChannelKind = (
  value: string
): value is ChannelKindInstalled =>
  (CHANNEL_KINDS as readonly string[]).includes(value)

const PURPOSE = "workspace-channel"
const scopeOf = (organizationId: string, kind: ChannelKindInstalled) =>
  `${organizationId}:${kind}`

export type WorkspaceChannelRecord = {
  kind: ChannelKindInstalled
  account: string
  status: "connected" | "expired"
  installedByName: string | null
  installedAt: Date
  checkedAt: Date | null
}

export async function listWorkspaceChannels(
  db: Db,
  organizationId: string
): Promise<WorkspaceChannelRecord[]> {
  return db
    .select({
      kind: workspaceChannel.kind,
      account: workspaceChannel.account,
      status: workspaceChannel.status,
      installedByName: user.name,
      installedAt: workspaceChannel.installedAt,
      checkedAt: workspaceChannel.checkedAt,
    })
    .from(workspaceChannel)
    .leftJoin(user, eq(user.id, workspaceChannel.installedBy))
    .where(eq(workspaceChannel.organizationId, organizationId))
}

/** Installs, or installs again, a channel for the workspace; returns true when it replaced one. */
export async function saveWorkspaceChannel(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  kind: ChannelKindInstalled,
  input: {
    account: string
    secret: Record<string, string>
    /** The service's id for where it is installed (Slack team, Discord server, GitHub installation, Linear org). */
    externalId?: string
  }
): Promise<boolean> {
  const [existing] = await db
    .select({ kind: workspaceChannel.kind })
    .from(workspaceChannel)
    .where(
      and(
        eq(workspaceChannel.organizationId, organizationId),
        eq(workspaceChannel.kind, kind)
      )
    )
    .limit(1)
  const now = new Date()
  const values = {
    account: input.account.slice(0, 200),
    externalId: input.externalId?.slice(0, 200) || null,
    sealed: sealSecret(
      serverSecret,
      PURPOSE,
      scopeOf(organizationId, kind),
      JSON.stringify(input.secret)
    ),
    status: "connected" as const,
    installedBy: userId,
    installedAt: now,
    checkedAt: now,
  }
  await db
    .insert(workspaceChannel)
    .values({ organizationId, kind, ...values })
    .onConflictDoUpdate({
      target: [workspaceChannel.organizationId, workspaceChannel.kind],
      set: values,
    })
  return Boolean(existing)
}

/** What the channel acts with, opened for the workspace; null when it is not installed. */
export async function readWorkspaceChannelSecret(
  db: Db,
  serverSecret: string,
  organizationId: string,
  kind: ChannelKindInstalled
): Promise<Record<string, string> | null> {
  const [row] = await db
    .select({ sealed: workspaceChannel.sealed })
    .from(workspaceChannel)
    .where(
      and(
        eq(workspaceChannel.organizationId, organizationId),
        eq(workspaceChannel.kind, kind)
      )
    )
    .limit(1)
  if (!row) return null
  return JSON.parse(
    openSecret(serverSecret, PURPOSE, scopeOf(organizationId, kind), row.sealed)
  ) as Record<string, string>
}

/** Where the service installed the workspace's channel (a GitHub installation id), while it is connected; else null. */
export async function workspaceChannelExternalId(
  db: Db,
  organizationId: string,
  kind: ChannelKindInstalled
): Promise<string | null> {
  const [row] = await db
    .select({
      externalId: workspaceChannel.externalId,
      status: workspaceChannel.status,
    })
    .from(workspaceChannel)
    .where(
      and(
        eq(workspaceChannel.organizationId, organizationId),
        eq(workspaceChannel.kind, kind)
      )
    )
    .limit(1)
  return row?.status === "connected" ? row.externalId : null
}

/** The workspace whose channel the service installed under this id, or null: how a channel knows whose event it is. */
export async function findChannelWorkspace(
  db: Db,
  kind: ChannelKindInstalled,
  externalId: string
): Promise<{ organizationId: string; status: "connected" | "expired" } | null> {
  if (!externalId) return null
  const [row] = await db
    .select({
      organizationId: workspaceChannel.organizationId,
      status: workspaceChannel.status,
    })
    .from(workspaceChannel)
    .where(
      and(
        eq(workspaceChannel.kind, kind),
        eq(workspaceChannel.externalId, externalId)
      )
    )
    .limit(1)
  return row ?? null
}

export type ChannelMember = {
  userId: string
  name: string
  role: string
}

/**
 * The member of the workspace with this email, or null: who a message on a channel comes from. A channel knows a
 * person by the email the service holds for them (a Slack profile, a mail's sender), so only people of the workspace
 * reach Eve there, as themselves; everyone else gets no answer.
 */
export async function findChannelMember(
  db: Db,
  organizationId: string,
  email: string
): Promise<ChannelMember | null> {
  const address = email.trim().toLowerCase()
  if (!address.includes("@")) return null
  const [row] = await db
    .select({ userId: user.id, name: user.name, role: member.role })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(
        eq(member.organizationId, organizationId),
        sql`lower(${user.email}) = ${address}`
      )
    )
    .limit(1)
  return row ?? null
}

/** A member of the workspace by their id, or null: who a task they started runs as when it runs again. */
export async function findWorkspaceMember(
  db: Db,
  organizationId: string,
  userId: string
): Promise<ChannelMember | null> {
  const [row] = await db
    .select({ userId: user.id, name: user.name, role: member.role })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId))
    )
    .limit(1)
  return row ?? null
}

/**
 * The member of the workspace who connected this account of a service to Eve (G2), or null: how a channel whose
 * service gives no email (GitHub gives a login) knows the person. Only someone who proved the account with its own
 * sign-in is found; a login alone, typed anywhere else, finds no one.
 */
export async function findIntegrationMember(
  db: Db,
  organizationId: string,
  service: string,
  account: string
): Promise<ChannelMember | null> {
  if (!account) return null
  const [row] = await db
    .select({ userId: user.id, name: user.name, role: member.role })
    .from(integration)
    .innerJoin(user, eq(user.id, integration.userId))
    .innerJoin(
      member,
      and(
        eq(member.userId, integration.userId),
        eq(member.organizationId, integration.organizationId)
      )
    )
    .where(
      and(
        eq(integration.organizationId, organizationId),
        eq(integration.service, service),
        sql`lower(${integration.account}) = ${account.toLowerCase()}`
      )
    )
    .limit(1)
  return row ?? null
}

/** Records how a check went: connected (with the account the service named) or expired. */
export async function setWorkspaceChannelStatus(
  db: Db,
  organizationId: string,
  kind: ChannelKindInstalled,
  status: "connected" | "expired",
  account?: string,
  externalId?: string
): Promise<void> {
  await db
    .update(workspaceChannel)
    .set({
      status,
      checkedAt: new Date(),
      ...(account ? { account: account.slice(0, 200) } : {}),
      ...(externalId ? { externalId: externalId.slice(0, 200) } : {}),
    })
    .where(
      and(
        eq(workspaceChannel.organizationId, organizationId),
        eq(workspaceChannel.kind, kind)
      )
    )
}

/** Removes a channel; returns what it acted with, for the service to forget it, or null when there was none. */
export async function removeWorkspaceChannel(
  db: Db,
  serverSecret: string,
  organizationId: string,
  kind: ChannelKindInstalled
): Promise<Record<string, string> | null> {
  const secret = await readWorkspaceChannelSecret(
    db,
    serverSecret,
    organizationId,
    kind
  ).catch(() => ({}))
  const removed = await db
    .delete(workspaceChannel)
    .where(
      and(
        eq(workspaceChannel.organizationId, organizationId),
        eq(workspaceChannel.kind, kind)
      )
    )
    .returning({ kind: workspaceChannel.kind })
  return removed.length ? (secret ?? {}) : null
}
