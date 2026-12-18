"use server"

import {
  addRepoNote,
  addRepository,
  deleteRepoNote,
  getDb,
  RepoInputError,
  updateRepoNote,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"

// Repository memory's writes (F9), for owners and admins in the workspace the session is active in. The answer names
// a key of Screens.F9.errors, never a technical message.

export type RepoResult =
  { ok: true; id?: string } | { ok: false; error: string }

type Note = { kind: string; text: string; source: string }

async function run(
  write: (tenant: {
    organizationId: string
    userId: string
  }) => Promise<string | boolean | null>
): Promise<RepoResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "notAllowed" }
  if (tenant.role !== "owner" && tenant.role !== "admin")
    return { ok: false, error: "notAllowed" }
  try {
    const done = await write(tenant)
    if (!done) return { ok: false, error: "gone" }
    revalidatePath("/knowledge/repo", "page")
    return typeof done === "string" ? { ok: true, id: done } : { ok: true }
  } catch (error) {
    if (error instanceof RepoInputError)
      return { ok: false, error: error.field }
    return { ok: false, error: "generic" }
  }
}

export async function addRepo(name: string): Promise<RepoResult> {
  return run(
    async (t) =>
      (await addRepository(getDb(), t.organizationId, t.userId, String(name)))
        .id
  )
}

export async function addNote(repoId: string, note: Note): Promise<RepoResult> {
  return run((t) =>
    addRepoNote(
      getDb(),
      t.organizationId,
      String(repoId),
      { userId: t.userId },
      { kind: note?.kind, text: note?.text, source: note?.source }
    )
  )
}

export async function editNote(id: string, note: Note): Promise<RepoResult> {
  return run((t) =>
    updateRepoNote(getDb(), t.organizationId, String(id), {
      kind: note?.kind,
      text: note?.text,
      source: note?.source,
    })
  )
}

export async function removeNote(id: string): Promise<RepoResult> {
  return run((t) => deleteRepoNote(getDb(), t.organizationId, String(id)))
}
