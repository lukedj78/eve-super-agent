import "server-only"

import type { PersonalMemory, TeamMemoryRecord } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { Memory } from "@/components/screens/memory/f1-personal-memory"
import type {
  MemorySuggestion,
  TeamMemory,
} from "@/components/screens/memory/f2-team-memory"

// The memory pages' records in the shape their views draw: dates as they read ("Dec 3", the year only when it is not
// this one), the source of a fact, and who wrote a team fact (a person, Eve, or a member who has since left).

async function dayFormat() {
  const format = await getFormatter()
  const year = new Date().getFullYear()
  return (date: Date) =>
    format.dateTime(date, {
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === year ? {} : { year: "numeric" }),
    })
}

export async function personalMemoryView(
  records: PersonalMemory[]
): Promise<Memory[]> {
  const day = await dayFormat()
  return records.map((record) => ({
    id: record.id,
    text: record.text,
    category: record.category,
    learned: day(record.createdAt),
    source:
      record.source === "import" || record.source === "you"
        ? { kind: record.source }
        : { kind: "chat", label: record.sourceLabel ?? undefined },
  }))
}

export async function teamMemoryView(records: TeamMemoryRecord[]) {
  const [day, t] = await Promise.all([
    dayFormat(),
    getTranslations("Screens.F2"),
  ])
  const memories = records
    .filter((record) => record.status === "active")
    .map((record): TeamMemory => ({
      id: record.id,
      text: record.text,
      scope: record.channel
        ? { kind: "channel", name: record.channel }
        : { kind: "workspace" },
      author:
        record.author?.kind === "agent"
          ? { name: t("eve"), agent: true }
          : { name: record.author?.name ?? t("former") },
      updated: day(record.updatedAt),
    }))
  const suggestions = records
    .filter((record) => record.status === "suggested")
    .map((record): MemorySuggestion => ({
      id: record.id,
      text: record.text,
      channel: record.channel ?? t("workspace"),
      heard: day(record.createdAt),
    }))
  return { memories, suggestions }
}
