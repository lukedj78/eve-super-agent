import "server-only"

import type { DocumentRecord, DocumentVersionRecord } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { KnowledgeDocument } from "@/components/screens/knowledge/knowledge-parts"
import type { DocumentVersion } from "@/components/screens/knowledge/n3-document"

// The knowledge pages' records as the views take them: dates said the way the reader says them, on the server, so the
// page and its first paint agree.

const DAY = 24 * 60 * 60 * 1000

export async function knowledgeWords() {
  const [t, format] = await Promise.all([
    getTranslations("Screens.knowledge"),
    getFormatter(),
  ])
  const now = new Date()
  const dayOf = (date: Date) =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  /** "Today, 09:12", "Yesterday", "Dec 14", "Dec 14, 2025". */
  const when = (date: Date) => {
    const days = Math.round((dayOf(now) - dayOf(date)) / DAY)
    if (days === 0)
      return t("today", {
        time: format.dateTime(date, { hour: "2-digit", minute: "2-digit" }),
      })
    if (days === 1) return t("yesterday")
    return format.dateTime(date, {
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    })
  }
  const document = (
    record: DocumentRecord & { passages?: number }
  ): KnowledgeDocument => ({
    id: record.id,
    title: record.title,
    kind: record.kind,
    folder: record.folder?.name ?? null,
    tags: record.tags,
    visibility: record.visibility,
    status: record.status,
    failure: record.failure,
    updated: when(record.updatedAt),
    indexed: record.indexedAt ? when(record.indexedAt) : null,
    sourceUrl: record.sourceUrl,
    passages: record.passages,
  })
  const version = (record: DocumentVersionRecord): DocumentVersion => {
    const restored = record.note?.match(/^restored:(\d+)$/)
    return {
      version: record.version,
      byline: [when(record.createdAt), record.author]
        .filter(Boolean)
        .join(", "),
      fileName: record.fileName,
      restoredFrom: restored ? Number(restored[1]) : null,
    }
  }
  return { when, document, version }
}
