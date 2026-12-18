"use server"

import {
  addToLibrary,
  deleteFromLibrary,
  getDb,
  LibraryInputError,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The library's writes (F7): a person uploads a file for the workspace or for themselves, and deletes what they may.
// Every call reads the tenant and the person again from the session. The answer names a message key
// (Screens.F7.errors), never a technical message.

export async function uploadToLibrary(form: FormData): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  const file = form.get("file")
  if (!(file instanceof File)) return { ok: false, error: "file" }
  try {
    await addToLibrary(getDb(), tenant.organizationId, tenant.userId, {
      name: file.name,
      mimeType: file.type,
      bytes: new Uint8Array(await file.arrayBuffer()),
      scope: form.get("personal") === "true" ? "personal" : "workspace",
    })
    revalidatePath("/library", "page")
    return { ok: true }
  } catch (error) {
    if (error instanceof LibraryInputError)
      return { ok: false, error: error.code }
    console.error("[library] upload failed", error)
    return { ok: false, error: "generic" }
  }
}

export async function removeFromLibrary(id: string): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  try {
    const done = await deleteFromLibrary(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      id
    )
    if (!done) return { ok: false, error: "missing" }
    revalidatePath("/library", "page")
    return { ok: true }
  } catch (error) {
    console.error("[library] delete failed", error)
    return { ok: false, error: "generic" }
  }
}
