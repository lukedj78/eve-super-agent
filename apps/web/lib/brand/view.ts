import "server-only"

import type {
  BrandAuthor,
  BrandRecord,
  BrandSections,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type {
  BrandContext,
  BrandDraft,
  BrandProposal,
} from "@/components/screens/memory/f8-brand-context"

// The brand context in the shape its view draws: section titles in the page's language, dates as they read ("Dec 14",
// the year only when it is not this one), who wrote each version, and Eve's proposal as the sections it changes.

export async function brandView(record: BrandRecord): Promise<{
  brand: BrandContext
  draft: BrandDraft
  proposal?: BrandProposal
}> {
  const [t, format] = await Promise.all([
    getTranslations("Screens.F8"),
    getFormatter(),
  ])
  const year = new Date().getFullYear()
  const day = (date: Date) =>
    format.dateTime(date, {
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === year ? {} : { year: "numeric" }),
    })
  const author = (who: BrandAuthor) =>
    who?.kind === "agent"
      ? { name: t("eve"), agent: true }
      : { name: who?.name ?? t("former") }
  const title = (id: string) => t(`section.${id}`)
  const body = (sections: BrandSections, id: string) =>
    sections.find((section) => section.id === id)?.body
  const changed = record.proposal
    ? [
        ...new Set(
          [...record.sections, ...record.proposal.sections].map((s) => s.id)
        ),
      ]
        .map((id) => ({
          id,
          removed: body(record.sections, id),
          added: body(record.proposal!.sections, id),
        }))
        .filter((change) => change.removed !== change.added)
    : []
  return {
    brand: {
      version: record.version,
      updated: day(record.updatedAt),
      author: author(record.author),
      sections: record.sections.map((section) => ({
        id: section.id,
        title: title(section.id),
        body: section.body,
      })),
      versions: record.versions.map((version) => {
        const said =
          version.restoredFrom !== null
            ? t("restoredFrom", { version: version.restoredFrom })
            : version.note ||
              t(version.version === 1 ? "firstVersion" : "noNote")
        return {
          version: version.version,
          date: day(version.createdAt),
          author: author(version.author),
          note:
            version.author?.kind === "agent" && version.author.approvedBy
              ? `${t("approvedBy", { name: version.author.approvedBy })}: ${said}`
              : said,
        }
      }),
    },
    draft: {
      sections: Object.fromEntries(
        record.sections.map((section) => [section.id, section.body])
      ),
      note: "",
    },
    proposal:
      record.proposal && changed.length > 0
        ? {
            reason: record.proposal.reason,
            changes: changed.map((change) => ({
              section: title(change.id),
              removed: change.removed,
              added: change.added,
            })),
          }
        : undefined,
  }
}
