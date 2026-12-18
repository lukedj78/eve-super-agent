import "server-only"

import { getDb, listLibrary } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { Asset } from "@/components/screens/memory/f7-library"
import { getSessionTenant } from "@/lib/session"

// What the library page reads (F7): the files the person can see in the workspace the session is active in, in the
// shape the view draws ("PNG · 1.4 MB", "Dec 14", who made it, the chat it came from), and each file's chat id.

export async function getLibraryPage(): Promise<{
  assets: Asset[]
  chats: Record<string, string>
}> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const [records, format, t] = await Promise.all([
    listLibrary(getDb(), tenant.organizationId, tenant.userId),
    getFormatter(),
    getTranslations("Screens.F8"),
  ])
  const year = new Date().getFullYear()
  const size = (bytes: number) =>
    bytes < 1024 * 1024
      ? format.number(Math.max(1, Math.round(bytes / 1024)), {
          style: "unit",
          unit: "kilobyte",
        })
      : format.number(bytes / (1024 * 1024), {
          style: "unit",
          unit: "megabyte",
          maximumFractionDigits: 1,
        })
  const extension = (name: string) => {
    const dot = name.lastIndexOf(".")
    return dot > 0 ? name.slice(dot + 1).toUpperCase() : ""
  }
  return {
    assets: records.map((record) => ({
      id: record.id,
      name: record.name,
      kind: record.kind,
      format: [extension(record.name), size(record.size)]
        .filter(Boolean)
        .join(" · "),
      created: format.dateTime(record.createdAt, {
        month: "short",
        day: "numeric",
        ...(record.createdAt.getFullYear() === year ? {} : { year: "numeric" }),
      }),
      author:
        record.author?.kind === "agent"
          ? { name: t("eve"), agent: true }
          : { name: record.author?.name ?? t("former") },
      chat: record.chat?.title,
      canDelete: record.canDelete,
      personal: record.scope === "personal",
    })),
    chats: Object.fromEntries(
      records
        .filter((record) => record.chat)
        .map((record) => [record.id, record.chat!.id])
    ),
  }
}
