import { and, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { user } from "./schema/auth.ts"
import { workspaceChannel } from "./schema/channels.ts"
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
  input: { account: string; secret: Record<string, string> }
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

/** Records how a check went: connected (with the account the service named) or expired. */
export async function setWorkspaceChannelStatus(
  db: Db,
  organizationId: string,
  kind: ChannelKindInstalled,
  status: "connected" | "expired",
  account?: string
): Promise<void> {
  await db
    .update(workspaceChannel)
    .set({
      status,
      checkedAt: new Date(),
      ...(account ? { account: account.slice(0, 200) } : {}),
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
