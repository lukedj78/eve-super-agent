"use server"

import {
  addDocument,
  addDocumentVersion,
  createFolder,
  deleteDocument,
  embeddingsFromEnv,
  getDb,
  indexQueued,
  KnowledgeAccessError,
  KnowledgeInputError,
  queueAllDocuments,
  queueDocument,
  readFileText,
  restoreDocumentVersion,
  safeUrl,
  setAccess,
  updateKnowledgeSettings,
  type AccessTarget,
  type KnowledgeSettings,
  type KnowledgeVisibility,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"
import { after } from "next/server"

import type { ActionResult } from "@/lib/settings/actions"

import { getAccessDialog, getReader } from "./data"
import { readLink } from "./fetch-link"
import { UPLOAD_MAX_BYTES } from "./limits"

// The knowledge pages' writes (N1 to N9). The workspace and the person are the session's, read again on every call;
// never an id of a workspace from the page. Indexing runs after the answer is sent (`after`), so an upload returns at
// once and the document shows "queued", then "ready". The answer names a message key (Screens.knowledge.errors), never a
// technical message.

const fail = (error: string): ActionResult => ({ ok: false, error })

function indexLater(organizationId: string) {
  after(async () => {
    try {
      await indexQueued(getDb(), organizationId, embeddingsFromEnv(), 20)
    } catch (error) {
      console.error("[knowledge] indexing after a write failed", error)
    }
  })
}

async function write(
  run: (reader: Awaited<ReturnType<typeof getReader>>) => Promise<boolean>,
  options: { index?: boolean } = {}
): Promise<ActionResult> {
  let reader
  try {
    reader = await getReader()
  } catch {
    return fail("signedOut")
  }
  try {
    if (!(await run(reader))) return fail("missing")
  } catch (error) {
    if (error instanceof KnowledgeInputError) return fail(error.code)
    if (error instanceof KnowledgeAccessError) return fail("notAllowed")
    console.error("[knowledge] write failed", error)
    return fail("generic")
  }
  if (options.index) indexLater(reader.organizationId)
  revalidatePath("/knowledge", "layout")
  return { ok: true }
}

const visibilityOf = (value: FormDataEntryValue | null): KnowledgeVisibility =>
  value === "restricted" ? "restricted" : "workspace"

const tagsOf = (value: FormDataEntryValue | null) =>
  String(value ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)

/** N2: a file, a link or pasted text, into a folder, with a visibility. */
export async function uploadDocument(form: FormData): Promise<ActionResult> {
  return write(
    async (reader) => {
      const kind = String(form.get("kind"))
      const folderId = String(form.get("folderId") ?? "") || null
      const common = {
        folderId,
        visibility: visibilityOf(form.get("visibility")),
        tags: tagsOf(form.get("tags")),
      }
      const db = getDb()
      if (kind === "file") {
        const files = form
          .getAll("file")
          .filter((f): f is File => f instanceof File)
        if (!files.length) throw new KnowledgeInputError("noFile")
        for (const file of files) {
          if (file.size > UPLOAD_MAX_BYTES)
            throw new KnowledgeInputError("tooLarge")
          const content = readFileText(
            file.name,
            file.type || null,
            new Uint8Array(await file.arrayBuffer())
          )
          await addDocument(db, reader, {
            ...common,
            title: file.name,
            kind: "file",
            content,
            fileName: file.name,
            mimeType: file.type || null,
            byteSize: file.size,
          })
        }
        return true
      }
      if (kind === "link") {
        const url = safeUrl(String(form.get("url") ?? ""))
        if (!url) throw new KnowledgeInputError("url")
        const page = await readLink(url)
        await addDocument(db, reader, {
          ...common,
          title: page.title,
          kind: "link",
          content: page.text,
          sourceUrl: url,
          byteSize: page.bytes,
        })
        return true
      }
      if (kind === "text") {
        const title = String(form.get("title") ?? "").trim()
        if (!title) throw new KnowledgeInputError("title")
        await addDocument(db, reader, {
          ...common,
          title,
          kind: "text",
          content: String(form.get("text") ?? ""),
        })
        return true
      }
      throw new KnowledgeInputError("kind")
    },
    { index: true }
  )
}

/** N3: a new version of a document from a new file. */
export async function uploadVersion(form: FormData): Promise<ActionResult> {
  return write(
    async (reader) => {
      const id = String(form.get("documentId") ?? "")
      const file = form.get("file")
      if (!(file instanceof File)) throw new KnowledgeInputError("noFile")
      if (file.size > UPLOAD_MAX_BYTES)
        throw new KnowledgeInputError("tooLarge")
      const content = readFileText(
        file.name,
        file.type || null,
        new Uint8Array(await file.arrayBuffer())
      )
      return (
        (await addDocumentVersion(getDb(), reader, id, {
          content,
          fileName: file.name,
          mimeType: file.type || null,
          byteSize: file.size,
        })) !== null
      )
    },
    { index: true }
  )
}

export async function newFolder(
  name: string,
  visibility: KnowledgeVisibility
): Promise<ActionResult> {
  return write(async (reader) => {
    await createFolder(getDb(), reader, { name, visibility })
    return true
  })
}

export async function removeDocument(id: string): Promise<ActionResult> {
  return write((reader) => deleteDocument(getDb(), reader, id))
}

/** Retry a failed document, or index one again. */
export async function reindexDocument(id: string): Promise<ActionResult> {
  return write((reader) => queueDocument(getDb(), reader, id), { index: true })
}

export async function restoreVersion(
  id: string,
  version: number
): Promise<ActionResult> {
  return write(
    async (reader) =>
      (await restoreDocumentVersion(getDb(), reader, id, version)) !== null,
    { index: true }
  )
}

/** N5: every failed document again, or every document (after a change of chunking or model). */
export async function reindexAll(
  only: "failed" | "all"
): Promise<ActionResult> {
  return write(
    async (reader) => {
      await queueAllDocuments(
        getDb(),
        reader,
        only === "failed" ? ["failed"] : undefined
      )
      return true
    },
    { index: true }
  )
}

/** N4: who may open a folder, a document or a page. */
export async function saveAccess(
  target: AccessTarget,
  visibility: KnowledgeVisibility,
  userIds: string[]
): Promise<ActionResult> {
  return write((reader) =>
    setAccess(getDb(), reader, target, { visibility, userIds })
  )
}

/** N4: what the access dialog shows, read when it opens. */
export async function loadAccess(target: AccessTarget) {
  try {
    return await getAccessDialog(target)
  } catch {
    return null
  }
}

/** N9 */
export async function saveKnowledgeSettings(
  input: KnowledgeSettings
): Promise<ActionResult> {
  return write(async (reader) => {
    await updateKnowledgeSettings(getDb(), reader, input)
    return true
  })
}
