"use server"

import {
  DriveInputError,
  getDb,
  refreshDriveCopy,
  saveDrive,
  uploadToDrive,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

// The files page's writes (E3), for anyone in the workspace the session is active in. An answer names a message key
// (Screens.E3.errors), never a technical message.

export async function uploadFile(form: FormData): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  const file = form.get("file")
  if (!(file instanceof File)) return { ok: false, error: "file" }
  try {
    await uploadToDrive(getDb(), tenant.organizationId, tenant.userId, {
      name: file.name,
      mimeType: file.type,
      bytes: new Uint8Array(await file.arrayBuffer()),
    })
  } catch (error) {
    if (error instanceof DriveInputError) return { ok: false, error: error.code }
    console.error("[drive] upload failed", error)
    return { ok: false, error: "generic" }
  }
  revalidatePath("/files", "page")
  return { ok: true }
}

/** Saves Eve's changes into the drive; busy when another save holds it, for the page to try again. */
export async function saveToDrive(): Promise<
  { ok: true } | { ok: false; busy: boolean }
> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, busy: false }
  try {
    const result = await saveDrive(getDb(), tenant.organizationId)
    if (result.state === "busy") return { ok: false, busy: true }
  } catch (error) {
    console.error("[drive] save failed", error)
    return { ok: false, busy: false }
  }
  revalidatePath("/files", "page")
  return { ok: true }
}

export async function copyDriveAgain(): Promise<{ ok: boolean }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false }
  await refreshDriveCopy(getDb(), tenant.organizationId)
  revalidatePath("/files", "page")
  return { ok: true }
}
