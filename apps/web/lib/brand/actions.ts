"use server"

import {
  BrandInputError,
  getDb,
  restoreBrand,
  reviewBrandProposal,
  saveBrand,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import type { BrandDraft } from "@/components/screens/memory/f8-brand-context"
import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The brand context's writes (F8), by owners and admins only, checked again on every call in the workspace the
// session is active in. The answer names a message key (Screens.F8.errors), never a technical message.

const fail = (error: string) => ({ ok: false as const, error })

async function run(
  write: (tenant: {
    organizationId: string
    userId: string
  }) => Promise<unknown>
): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  if (tenant.role !== "owner" && tenant.role !== "admin")
    return fail("notAllowed")
  try {
    if ((await write(tenant)) === false) return fail("missing")
    revalidatePath("/knowledge/brand", "page")
    return { ok: true }
  } catch (error) {
    if (error instanceof BrandInputError) return fail(error.code)
    console.error("[brand] write failed", error)
    return fail("generic")
  }
}

export async function saveBrandVersion(draft: BrandDraft) {
  return run((t) =>
    saveBrand(getDb(), t.organizationId, t.userId, {
      sections: Object.entries(draft.sections).map(([id, body]) => ({
        id,
        body,
      })),
      note: draft.note,
    })
  )
}

export async function restoreBrandVersion(version: number) {
  return run((t) => restoreBrand(getDb(), t.organizationId, t.userId, version))
}

export async function decideBrandProposal(
  id: string,
  decision: "approve" | "decline"
) {
  return run((t) =>
    reviewBrandProposal(getDb(), t.organizationId, t.userId, id, decision)
  )
}
