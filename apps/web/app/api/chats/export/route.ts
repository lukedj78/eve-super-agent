import { isChatChannel } from "@eve-super-agent/db"

import { getHistoryCsv } from "@/lib/chats/data"
import { getSessionTenant } from "@/lib/session"

// GET /api/chats/export?channel=: the conversations of All conversations (B17) as a CSV file, the same ones the page
// shows: a person's own, or the whole workspace's for its owners and admins.
export async function GET(request: Request) {
  if (!(await getSessionTenant())) return new Response(null, { status: 401 })
  const asked = new URL(request.url).searchParams.get("channel")
  const csv = await getHistoryCsv(isChatChannel(asked) ? asked : "all")
  const day = new Date().toISOString().slice(0, 10)
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="conversations-${day}.csv"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  })
}
