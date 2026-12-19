"use server"

import {
  addPersonalMemories,
  addTeamMemory,
  deletePersonalMemory,
  deleteTeamMemory,
  getDb,
  isMemoryCategory,
  listPersonalMemories,
  MemoryInputError,
  saveMemorySettings,
  updatePersonalMemory,
  updateTeamMemory,
  type MemoryCategory,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { getSessionTenant } from "@/lib/session"
import type { ActionResult } from "@/lib/settings/actions"

import { readMemories } from "./import"

// The memory pages' writes (F1, F2, F3). A person changes only their own facts, in the workspace the session is active
// in; team facts are changed by owners and admins only. The answer names a message key (Screens.F1.errors or
// Screens.F2.errors), never a technical message.

const fail = (error: string): ActionResult => ({ ok: false, error })

async function run(
  write: (tenant: {
    organizationId: string
    userId: string
    role: string
  }) => Promise<boolean>,
  options: { team?: boolean; refresh?: boolean } = {}
): Promise<ActionResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return fail("signedOut")
  if (options.team && tenant.role !== "owner" && tenant.role !== "admin")
    return fail("notAllowed")
  try {
    if (!(await write(tenant))) return fail("missing")
  } catch (error) {
    if (error instanceof MemoryInputError) return fail(error.code)
    console.error("[memory] write failed", error)
    return fail("generic")
  }
  // From the chat (B12) nothing on screen shows the list: the Memory page reads it fresh when it opens, and refreshing
  // the chat would only redraw it.
  if (options.refresh !== false)
    revalidatePath(
      options.team ? "/settings/team-memory" : "/settings/memory",
      "page"
    )
  return { ok: true }
}

export async function editMemory(
  id: string,
  text: string
): Promise<ActionResult> {
  return run(
    async (t) =>
      (await updatePersonalMemory(getDb(), t.organizationId, t.userId, id, {
        text,
      })) !== null
  )
}

export async function forgetMemory(id: string): Promise<ActionResult> {
  return run((t) =>
    deletePersonalMemory(getDb(), t.organizationId, t.userId, id)
  )
}

export async function saveMemoryPreferences(settings: {
  save: boolean
  askFirst: boolean
}): Promise<ActionResult> {
  return run(async (t) => {
    await saveMemorySettings(getDb(), t.organizationId, t.userId, settings)
    return true
  })
}

export type ReadAnswer =
  | {
      ok: true
      facts: {
        id: string
        text: string
        category: MemoryCategory
        known: boolean
      }[]
      unread: number[]
    }
  | { ok: false; error: string }

/** F3: reads the pasted text into facts, and marks the ones the person's memory already holds. Saves nothing. */
export async function readImport(text: string): Promise<ReadAnswer> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  if (text.length > 20000) return { ok: false, error: "tooLong" }
  const { facts, unread } = readMemories(text)
  const known = new Set(
    (
      await listPersonalMemories(getDb(), tenant.organizationId, tenant.userId)
    ).map((m) => m.text.toLowerCase())
  )
  return {
    ok: true,
    facts: facts.map((fact) => ({
      id: String(fact.line),
      text: fact.text,
      category: fact.category,
      known: known.has(fact.text.toLowerCase()),
    })),
    unread,
  }
}

/** F3: saves the facts the person ticked, marked as imported. */
export async function saveImport(
  facts: { text: string; category: string }[]
): Promise<ActionResult> {
  if (facts.length > 200) return fail("tooLong")
  return run(async (t) => {
    await addPersonalMemories(
      getDb(),
      t.organizationId,
      t.userId,
      facts.map((fact) => ({
        text: fact.text,
        category: isMemoryCategory(fact.category)
          ? fact.category
          : "preferences",
        source: "import" as const,
      }))
    )
    return true
  })
}

export async function addTeamFact(input: {
  text: string
  channel: string
}): Promise<ActionResult> {
  return run(
    async (t) => {
      await addTeamMemory(
        getDb(),
        t.organizationId,
        { userId: t.userId },
        { text: input.text, channel: input.channel || null }
      )
      return true
    },
    { team: true }
  )
}

export async function editTeamFact(
  id: string,
  input: { text: string; channel: string }
): Promise<ActionResult> {
  return run(
    async (t) =>
      (await updateTeamMemory(getDb(), t.organizationId, id, {
        text: input.text,
        channel: input.channel || null,
      })) !== null,
    { team: true }
  )
}

export async function deleteTeamFact(id: string): Promise<ActionResult> {
  return run((t) => deleteTeamMemory(getDb(), t.organizationId, id), {
    team: true,
  })
}

/** Keeps a fact Eve heard in a channel as team memory. */
export async function keepSuggestion(id: string): Promise<ActionResult> {
  return run(
    async (t) =>
      (await updateTeamMemory(getDb(), t.organizationId, id, {
        status: "active",
      })) !== null,
    {
      team: true,
    }
  )
}

/**
 * B12: Undo on a fact Eve saved in the chat. Forgets the person's newest fact with exactly that text in the active
 * workspace; `missing` when there is none (already changed or forgotten on the Memory page).
 */
export async function undoRemembered(text: string): Promise<ActionResult> {
  const wanted = String(text ?? "").trim()
  if (!wanted) return fail("missing")
  return run(
    async (t) => {
      const found = (
        await listPersonalMemories(getDb(), t.organizationId, t.userId, wanted)
      ).find((fact) => fact.text === wanted)
      return found
        ? deletePersonalMemory(getDb(), t.organizationId, t.userId, found.id)
        : false
    },
    { refresh: false }
  )
}

/** B12: "Save after all" on a fact the person skipped in the chat: kept as a fact from a chat. */
export async function rememberAfterAll(
  text: string,
  category: string
): Promise<ActionResult> {
  return run(
    async (t) => {
      await addPersonalMemories(getDb(), t.organizationId, t.userId, [
        {
          text,
          category: isMemoryCategory(category) ? category : "preferences",
          source: "chat",
        },
      ])
      return true
    },
    { refresh: false }
  )
}
