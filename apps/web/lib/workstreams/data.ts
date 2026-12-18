import "server-only"

import { getDb, listWorkstreams } from "@eve-super-agent/db"
import { getFormatter } from "next-intl/server"

import type { Workstream } from "@/components/screens/memory/f11-workstreams"
import { getSessionTenant } from "@/lib/session"

// What the ongoing work page reads (F11): the person's own pieces of work in the workspace the session is active in,
// with the chat each one was last worked on, so "Open chats" goes there.

export async function getWorkstreamsPage(): Promise<{
  workstreams: Workstream[]
  latestChat: Record<string, string>
}> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const [records, format] = await Promise.all([
    listWorkstreams(getDb(), tenant.organizationId, tenant.userId),
    getFormatter(),
  ])
  const year = new Date().getFullYear()
  return {
    workstreams: records.map((record) => ({
      id: record.id,
      name: record.name,
      status: record.status,
      summary: record.summary,
      next: record.nextStep ?? undefined,
      touched: format.dateTime(record.touchedAt, {
        month: "short",
        day: "numeric",
        ...(record.touchedAt.getFullYear() === year ? {} : { year: "numeric" }),
      }),
      chats: record.chatIds.length,
    })),
    latestChat: Object.fromEntries(
      records
        .filter((record) => record.chatIds[0])
        .map((record) => [record.id, record.chatIds[0]!])
    ),
  }
}
