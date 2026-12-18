import "server-only"

import {
  APPROVAL_ACTIONS,
  CORE_MODULES,
  MODEL_PROVIDER_NAMES,
  getApprovalPolicy,
  getDb,
  countWorkspaceBrowserIdentities,
  getEnabledModules,
  listAudit,
  MODULE_NEEDS,
  OPTIONAL_MODULES,
  recordAudit,
  schema,
  type AuditEntry,
} from "@eve-super-agent/db"
import type { TenantCaller } from "@eve-super-agent/auth"
import { eq } from "drizzle-orm"
import { getFormatter, getTranslations } from "next-intl/server"

import type { Module } from "@/components/screens/admin/h2-capabilities"
import type {
  ApprovalDefaults,
  ApprovalRule,
} from "@/components/screens/admin/h4-approvals"
import type {
  AuditEvent,
  AuditRange,
} from "@/components/screens/admin/h5-audit"
import { personTimeZone } from "@/lib/schedules/data"
import { getSessionTenant, getSessionWorkspace } from "@/lib/session"

// The admin pages' reads (H2 capabilities, H5 audit trail) and the one way every admin write records itself in the
// trail. Owners and admins only: a member reads the modules without switches and never the trail.

const DAY_MS = 86_400_000

export const isManager = (tenant: TenantCaller) =>
  tenant.role === "owner" || tenant.role === "admin"

/**
 * Adds a change to the workspace's trail, as the caller. A trail that cannot be written never undoes the change that
 * was already made: it is logged on the server instead.
 */
export async function recordChange(
  tenant: TenantCaller,
  change: {
    action: string
    area: string
    params?: Record<string, string>
    undo?: Record<string, string> | null
  }
) {
  try {
    const db = getDb()
    const [me] = await db
      .select({ name: schema.user.name })
      .from(schema.user)
      .where(eq(schema.user.id, tenant.userId))
      .limit(1)
    await recordAudit(db, tenant.organizationId, {
      actorId: tenant.userId,
      actorName: me?.name ?? "",
      ...change,
    })
  } catch (error) {
    console.error(
      "Could not record the change in the audit trail:",
      error instanceof Error ? error.message : error
    )
  }
}

/** H2: the core modules, then the optional ones on or off for this workspace. */
export async function getCapabilitiesPage(): Promise<{
  modules: Module[]
  workspace: string
  readOnly: boolean
  /** Identities Eve's browser keeps in the workspace: turning the browser off deletes them (H6). */
  browserIdentities: number
}> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const [enabled, workspace, browserIdentities] = await Promise.all([
    getEnabledModules(getDb(), tenant.organizationId),
    getSessionWorkspace(),
    countWorkspaceBrowserIdentities(getDb(), tenant.organizationId),
  ])
  const modules: Module[] = [
    ...CORE_MODULES.map((id): Module => ({ id, state: "always" })),
    ...OPTIONAL_MODULES.map((id): Module => ({
      id,
      state: enabled.includes(id) ? "on" : "off",
      // No channel is connected yet (H7): a module that needs one says so.
      needs: MODULE_NEEDS[id],
    })),
  ]
  return {
    modules,
    workspace: workspace?.name ?? "",
    readOnly: !isManager(tenant),
    browserIdentities,
  }
}

/** H4: the defaults and one rule per kind of action, with the product's defaults where the workspace chose nothing. */
export async function getApprovalsPage(): Promise<{
  defaults: ApprovalDefaults
  rules: ApprovalRule[]
  readOnly: boolean
}> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const policy = await getApprovalPolicy(getDb(), tenant.organizationId)
  return {
    defaults: {
      newTools: policy.newTools,
      expiry: policy.expiry,
      answeredBy: policy.answeredBy,
    },
    rules: APPROVAL_ACTIONS.map((action): ApprovalRule => ({
      action,
      rule: policy.rules[action],
    })),
    readOnly: !isManager(tenant),
  }
}

export const AUDIT_RANGES = ["today", "7d", "30d", "all"] as const

export function isAuditRange(value: unknown): value is AuditRange {
  return (
    typeof value === "string" &&
    (AUDIT_RANGES as readonly string[]).includes(value)
  )
}

/** The start of the person's day, in their zone. */
function startOfDay(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now)
  const part = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0)
  const elapsed =
    (part("hour") * 3600 + part("minute") * 60 + part("second")) * 1000 +
    now.getMilliseconds()
  return new Date(now.getTime() - elapsed)
}

/** H5: the workspace's events in a period, worded in the reader's language. Null for a member: the page is not theirs. */
export async function getAuditPage(
  range: AuditRange,
  now: Date = new Date()
): Promise<AuditEvent[] | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const timeZone = await personTimeZone(tenant.userId)
  const since =
    range === "today"
      ? startOfDay(now, timeZone)
      : range === "7d"
        ? new Date(now.getTime() - 7 * DAY_MS)
        : range === "30d"
          ? new Date(now.getTime() - 30 * DAY_MS)
          : null
  const entries = await listAudit(getDb(), tenant.organizationId, since)
  return auditView(entries, timeZone, now)
}

/** The trail's entries as the page draws them: "10:42", "Yesterday" or "15 Dec", and the change in words. */
export async function auditView(
  entries: AuditEntry[],
  timeZone: string,
  now: Date = new Date()
): Promise<AuditEvent[]> {
  const [t, format] = await Promise.all([
    getTranslations("Screens.H5"),
    getFormatter(),
  ])
  const words = await changeWords()
  const dayKey = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
  const today = dayKey(now)
  const yesterday = dayKey(new Date(now.getTime() - DAY_MS))
  const year = (date: Date) =>
    format.dateTime(date, { timeZone, year: "numeric" })
  const when = (date: Date) => {
    const key = dayKey(date)
    if (key === today)
      return format.dateTime(date, {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
    if (key === yesterday) return t("yesterday")
    return format.dateTime(date, {
      timeZone,
      month: "short",
      day: "numeric",
      ...(year(date) === year(now) ? {} : { year: "numeric" }),
    })
  }
  return entries.map((entry): AuditEvent => ({
    id: entry.id,
    when: when(entry.createdAt),
    at: entry.createdAt.toISOString(),
    who: entry.byAgent
      ? { name: "Eve", agent: true }
      : { name: entry.actorName || t("someone") },
    onBehalfOf: entry.byAgent ? entry.actorName : undefined,
    kind: entry.kind,
    change: words(entry.action, entry.params),
    where: t(`areas.${entry.area}`),
    undo:
      entry.kind === "signin"
        ? "none"
        : entry.undoneAt
          ? "undone"
          : entry.undo
            ? "available"
            : "never",
  }))
}

/** A change in words, from its action and parameters. An undo words the change it reverted. */
export async function changeWords() {
  const [t, h2, h3, h4, h7, h8, h10, f10, admin, settings] = await Promise.all([
    getTranslations("Screens.H5.events"),
    getTranslations("Screens.H2.modules"),
    getTranslations("Screens.H3"),
    getTranslations("Screens.H4"),
    getTranslations("Screens.H7.kind"),
    getTranslations("Screens.H8"),
    getTranslations("Screens.H10.mode"),
    getTranslations("Screens.F10"),
    getTranslations("Admin.roles"),
    getTranslations("Settings.appearance.models"),
  ])
  const role = (value = "") =>
    ["owner", "admin", "member"].includes(value) ? admin(value) : value
  const model = (value = "") => {
    const key = value.split("/")[1]?.replace(".", "")
    return key && settings.has(key)
      ? settings(key).split(" · ")[0]!
      : t("defaultModel")
  }
  const providerName = (id = "") =>
    id === "default"
      ? h3("defaultProvider")
      : ((MODEL_PROVIDER_NAMES as Record<string, string>)[id] ?? id)
  const words = (action: string, params: Record<string, string>): string => {
    switch (action) {
      case "module.on":
      case "module.off":
        return t(action === "module.on" ? "moduleOn" : "moduleOff", {
          module: h2.has(`${params.module}.name`)
            ? h2(`${params.module}.name`)
            : (params.module ?? ""),
        })
      case "model.changed":
        return t("modelChanged", { model: model(params.model) })
      case "member.invited":
        return t("memberInvited", {
          email: params.email ?? "",
          role: role(params.role),
        })
      case "member.role":
        return t("memberRole", {
          name: params.name ?? "",
          role: role(params.role),
        })
      case "member.removed":
        return t("memberRemoved", { name: params.name ?? "" })
      case "invitation.cancelled":
        return t("invitationCancelled", { email: params.email ?? "" })
      case "approval.rule":
        return t("approvalRule", {
          action: h4.has(`action.${params.action}.name`)
            ? h4(`action.${params.action}.name`)
            : (params.action ?? ""),
          rule: h4.has(`rule.${params.rule}`)
            ? h4(`rule.${params.rule}`)
            : (params.rule ?? ""),
        })
      case "approval.default": {
        const option = {
          newTools: "short",
          expiry: "expiryOption",
          answeredBy: "answeredByOption",
        }[params.setting ?? ""]
        return t("approvalDefault", {
          setting: option ? h4(params.setting!) : (params.setting ?? ""),
          value:
            option && h4.has(`${option}.${params.value}`)
              ? h4(`${option}.${params.value}`)
              : (params.value ?? ""),
        })
      }
      case "provider.saved":
      case "provider.replaced":
      case "provider.removed":
        return t(
          {
            "provider.saved": "providerKeySaved",
            "provider.replaced": "providerKeyReplaced",
            "provider.removed": "providerRemoved",
          }[action],
          { provider: providerName(params.provider) }
        )
      case "watch.added":
        return t("watchAdded", { name: params.name ?? "" })
      case "watch.mode":
        return t("watchMode", {
          name: params.name ?? "",
          mode: h10.has(params.mode ?? "")
            ? h10(params.mode!)
            : (params.mode ?? ""),
        })
      case "watch.defaults":
        return t("watchDefaults")
      case "dataRole.saved":
        return t("dataRoleSaved", {
          name: params.name ?? "",
          role: params.role ?? "",
        })
      case "source.added":
        return t("sourceAdded", { name: params.name ?? "" })
      case "source.removed":
        return t("sourceRemoved", { name: params.name ?? "" })
      case "dataModel.added":
        return t("dataModelAdded", { name: params.name ?? "" })
      case "dataModel.access":
        return t("dataModelAccess", {
          name: params.name ?? "",
          access: f10.has(`access.${params.access}`)
            ? f10(`access.${params.access}`)
            : (params.access ?? ""),
        })
      case "support.saved":
        return t("supportSaved")
      case "agent.action": {
        // One of Eve's actions (T-16): the kind from the approval policy, then what it did in the words it was asked.
        const what = (params.what ?? "").replace(/\?$/, "")
        const kind = h4.has(`action.${params.action}.name`)
          ? h4(`action.${params.action}.name`)
          : (params.action ?? "")
        return params.approvedBy
          ? t("agentActionApproved", {
              action: kind,
              what,
              name: params.approvedBy,
            })
          : t("agentAction", { action: kind, what })
      }
      case "dataModel.removed":
        return t("dataModelRemoved", { name: params.name ?? "" })
      case "dataRole.removed":
        return t("dataRoleRemoved", { name: params.name ?? "" })
      case "access.role":
        return t("accessRole", {
          role: h8.has(`role.${params.role}`)
            ? h8(`role.${params.role}`)
            : (params.role ?? ""),
          level: h8.has(`level.${params.level}`)
            ? h8(`level.${params.level}`)
            : (params.level ?? ""),
        })
      case "access.channel":
        return t("accessChannel", {
          channel: h7.has(`${params.channel}.name`)
            ? h7(`${params.channel}.name`)
            : (params.channel ?? ""),
          who: h8.has(`who.${params.who}`)
            ? h8(`who.${params.who}`)
            : (params.who ?? ""),
        })
      case "access.person":
        return t("accessPerson", {
          name: params.name ?? "",
          level: h8.has(`level.${params.level}`)
            ? h8(`level.${params.level}`)
            : (params.level ?? ""),
        })
      case "access.person.removed":
        return t("accessPersonRemoved", { name: params.name ?? "" })
      case "channel.added":
      case "channel.removed": {
        const channel = h7.has(`${params.channel}.name`)
          ? h7(`${params.channel}.name`)
          : (params.channel ?? "")
        return action === "channel.added"
          ? t("channelAdded", { channel, account: params.account ?? "" })
          : t("channelRemoved", { channel })
      }
      case "webhook.created":
      case "webhook.rotated":
      case "webhook.paused":
      case "webhook.resumed":
      case "webhook.deleted":
        return t(
          {
            "webhook.created": "webhookCreated",
            "webhook.rotated": "webhookRotated",
            "webhook.paused": "webhookPaused",
            "webhook.resumed": "webhookResumed",
            "webhook.deleted": "webhookDeleted",
          }[action],
          { name: params.name ?? "" }
        )
      case "model.route":
        return t("modelRoute", {
          job:
            params.job === "fallback"
              ? h3("fallback")
              : h2.has(`${params.job}.name`)
                ? h2(`${params.job}.name`)
                : (params.job ?? ""),
          provider: providerName(params.provider),
        })
      case "audit.undone": {
        const { action: original = "", ...rest } = params
        return t("undone", { change: words(original, rest) })
      }
      case "signin":
        return t("signin")
    }
    return action
  }
  return words
}
