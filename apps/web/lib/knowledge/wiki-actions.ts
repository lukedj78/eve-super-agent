"use server"

import {
  createPage,
  decideProposal,
  deletePage,
  getDb,
  getPage,
  KnowledgeAccessError,
  KnowledgeInputError,
  linkFirstMention,
  publishPage,
  restorePageVersion,
  suggestLinks,
  updatePage,
  type KnowledgeVisibility,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import type { ActionResult } from "@/lib/settings/actions"

import { getReader } from "./data"
import { findWikiPages } from "./wiki-data"

// The wiki's writes (N7, N8, N11). The person is the session's, read again on every call. The agent never publishes:
// its edits arrive as proposals, and a person approves or rejects them here.

type Reader = Awaited<ReturnType<typeof getReader>>
export type WikiResult = ActionResult & { slug?: string }

async function write(
  run: (reader: Reader) => Promise<string | boolean | null>
): Promise<WikiResult> {
  let reader
  try {
    reader = await getReader()
  } catch {
    return { ok: false, error: "signedOut" }
  }
  try {
    const done = await run(reader)
    if (done === null || done === false) return { ok: false, error: "missing" }
    revalidatePath("/knowledge", "layout")
    return typeof done === "string" ? { ok: true, slug: done } : { ok: true }
  } catch (error) {
    if (error instanceof KnowledgeInputError)
      return { ok: false, error: error.code }
    if (error instanceof KnowledgeAccessError)
      return { ok: false, error: "notAllowed" }
    console.error("[knowledge] wiki write failed", error)
    return { ok: false, error: "generic" }
  }
}

export type PageInput = {
  title: string
  body: string
  tags: string[]
  visibility?: KnowledgeVisibility
}

export async function newPage(input: PageInput): Promise<WikiResult> {
  return write(
    async (reader) => (await createPage(getDb(), reader, input)).slug
  )
}

/** Saves a page; answers with its address, which follows a new title. */
export async function savePage(
  id: string,
  input: PageInput
): Promise<WikiResult> {
  return write(async (reader) => {
    const db = getDb()
    const version = await updatePage(db, reader, id, {
      title: input.title,
      body: input.body,
      tags: input.tags,
    })
    if (version === null) return null
    return (await getPage(db, reader, id))?.slug ?? null
  })
}

export async function publishWikiPage(id: string): Promise<WikiResult> {
  return write((reader) => publishPage(getDb(), reader, id))
}

export async function restoreWikiVersion(
  id: string,
  version: number
): Promise<WikiResult> {
  return write(
    async (reader) =>
      (await restorePageVersion(getDb(), reader, id, version)) !== null
  )
}

export async function removeWikiPage(id: string): Promise<WikiResult> {
  return write((reader) => deletePage(getDb(), reader, id))
}

/** Turns the first plain mention of `title` in another page into a [[link]]. */
export async function linkMention(
  fromPageId: string,
  title: string
): Promise<WikiResult> {
  return write(async (reader) => {
    const db = getDb()
    const page = await getPage(db, reader, fromPageId)
    if (!page) return null
    const body = linkFirstMention(page.body, title, title)
    if (!body) throw new KnowledgeInputError("mentionGone")
    return (await updatePage(db, reader, fromPageId, { body })) !== null
  })
}

/** Looks for plain mentions of other pages and lists them as Eve's link suggestions; no model is called. */
export async function findLinks(
  id: string
): Promise<WikiResult & { found?: number }> {
  let found = 0
  const result = await write(async (reader) => {
    found = await suggestLinks(getDb(), reader, id)
    return true
  })
  return { ...result, found }
}

export async function decide(
  proposalId: string,
  approve: boolean
): Promise<WikiResult> {
  return write(async (reader) => {
    const done = await decideProposal(getDb(), reader, proposalId, approve)
    return done !== null
  })
}

/** [[ completion in the editor. */
export async function completePages(typed: string) {
  try {
    return await findWikiPages(typed)
  } catch {
    return []
  }
}
