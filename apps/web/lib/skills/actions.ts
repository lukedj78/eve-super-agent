"use server"

import {
  createSkill,
  deleteSkill,
  editSkill,
  getDb,
  reviewSkillProposal,
  rollbackSkill,
  SkillInputError,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The skills page's writes (F4), by owners and admins only, checked again on every call in the workspace the session
// is active in. The answer names a message key (Screens.F4.errors), never a technical message.

export type SkillDraft = {
  name: string
  summary: string
  trigger: string
  steps: string[]
  note: string
  active: boolean
}

const fail = (error: string) => ({ ok: false as const, error })

async function run<T>(
  write: (tenant: { organizationId: string; userId: string }) => Promise<T>
): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  if (tenant.role !== "owner" && tenant.role !== "admin")
    return fail("notAllowed")
  try {
    const value = await write(tenant)
    if (value === null || value === false) return fail("missing")
    revalidatePath("/knowledge/skills", "page")
    return { ok: true, value }
  } catch (error) {
    if (error instanceof SkillInputError) return fail(error.code)
    console.error("[skills] write failed", error)
    return fail("generic")
  }
}

const done = <T>(
  result: { ok: true; value: T } | { ok: false; error: string }
): ActionResult => (result.ok ? { ok: true } : result)

/** A new skill; the answer carries its id so the page can open it. */
export async function addSkill(
  draft: SkillDraft
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const result = await run((t) =>
    createSkill(
      getDb(),
      t.organizationId,
      { userId: t.userId },
      { ...draft, status: draft.active ? "active" : "draft" }
    )
  )
  return result.ok ? { ok: true, id: result.value.id } : result
}

export async function saveSkillVersion(
  id: string,
  draft: SkillDraft
): Promise<ActionResult> {
  return done(
    await run((t) =>
      editSkill(
        getDb(),
        t.organizationId,
        id,
        { userId: t.userId },
        { ...draft, status: draft.active ? "active" : "draft" }
      )
    )
  )
}

export async function decideSkillProposal(
  id: string,
  keep: boolean
): Promise<ActionResult> {
  return done(
    await run((t) => reviewSkillProposal(getDb(), t.organizationId, id, keep))
  )
}

export async function rollBackSkill(
  id: string,
  version: number
): Promise<ActionResult> {
  return done(
    await run((t) => rollbackSkill(getDb(), t.organizationId, id, version))
  )
}

export async function removeSkill(id: string): Promise<ActionResult> {
  return done(await run((t) => deleteSkill(getDb(), t.organizationId, id)))
}
