"use server"

import {
  getDb,
  getEnabledModules,
  recordTicketTest,
  replyToSupportCase,
  resolveSupportCase,
  saveSupportSettings,
  schema,
  setSupportTakeover,
  SupportInputError,
  ticketTargetFor,
  type SupportSettingsDraft,
  type TicketSystemKind,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

import { testTicketSystem } from "./tickets"

// The support pages' writes. On the console (K1) anyone in the workspace takes a conversation over, replies on it and
// resolves it, once the Customer support module is on; the settings (K3) are for owners and admins, and saving them
// goes in the audit trail. An answer names a key of Screens.K1.errors or Screens.K3.errors, never a technical message.

export type SupportResult = { ok: true } | { ok: false; error: string }

async function supportTenant() {
  const tenant = await getSessionTenant()
  if (!tenant) return null
  const modules = await getEnabledModules(getDb(), tenant.organizationId)
  return modules.includes("support") ? tenant : null
}

const changed = (): SupportResult => {
  revalidatePath("/support", "page")
  return { ok: true }
}

export async function takeOver(
  caseId: string,
  on: boolean
): Promise<SupportResult> {
  const tenant = await supportTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const result = await setSupportTakeover(
    getDb(),
    tenant.organizationId,
    String(caseId),
    tenant.userId,
    on === true
  )
  return result === "ok" ? changed() : { ok: false, error: result }
}

export async function sendReply(
  caseId: string,
  text: string
): Promise<SupportResult> {
  const tenant = await supportTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const db = getDb()
  const [person] = await db
    .select({ name: schema.user.name })
    .from(schema.user)
    .where(eq(schema.user.id, tenant.userId))
  const result = await replyToSupportCase(
    db,
    tenant.organizationId,
    String(caseId),
    tenant.userId,
    person?.name ?? "",
    String(text ?? "")
  )
  return result === "ok" ? changed() : { ok: false, error: result }
}

export async function resolveCase(caseId: string): Promise<SupportResult> {
  const tenant = await supportTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const done = await resolveSupportCase(
    getDb(),
    tenant.organizationId,
    String(caseId),
    tenant.userId
  )
  return done ? changed() : { ok: false, error: "taken" }
}

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

export async function saveSupport(
  draft: SupportSettingsDraft
): Promise<SupportResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    await saveSupportSettings(getDb(), tenant.organizationId, {
      refundDays: String(draft?.refundDays ?? ""),
      refundLimit: String(draft?.refundLimit ?? ""),
      currency: String(draft?.currency ?? ""),
      cancelBeforeShipping: draft?.cancelBeforeShipping === true,
      returns: draft?.returns === true,
      addressAfterShipping: draft?.addressAfterShipping === true,
      overLimit: String(draft?.overLimit ?? ""),
      channels:
        draft?.channels && typeof draft.channels === "object"
          ? draft.channels
          : {},
      ticketSystem: String(draft?.ticketSystem ?? ""),
      ticketTarget: String(draft?.ticketTarget ?? ""),
      helpFolderId:
        draft?.helpFolderId === undefined
          ? undefined
          : String(draft.helpFolderId),
    })
    await recordChange(tenant, {
      action: "support.saved",
      area: "support",
      params: {},
    })
    revalidatePath("/admin/support", "page")
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof SupportInputError ? error.field : "generic",
    }
  }
}

export type TicketTestResult =
  | { ok: true; test: "ok" | "failed"; testedAt: number }
  | { ok: false; error: string }

const isTicketSystem = (value: unknown): value is TicketSystemKind =>
  value === "built-in" || value === "email" || value === "webhook"

/** Tests the ticket system as the form holds it, saved or not; the result shows once it is the saved one. */
export async function testTickets(
  system: string,
  target: string
): Promise<TicketTestResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (!isTicketSystem(system)) return { ok: false, error: "generic" }
  const value = String(target ?? "").trim()
  const passed = await testTicketSystem(system, value)
  const now = new Date()
  await recordTicketTest(
    getDb(),
    tenant.organizationId,
    system,
    ticketTargetFor(system, value) ?? value,
    passed,
    now
  )
  // The time goes back as a number: the page writes it in the reader's language and time zone.
  return {
    ok: true,
    test: passed ? "ok" : "failed",
    testedAt: now.getTime(),
  }
}
