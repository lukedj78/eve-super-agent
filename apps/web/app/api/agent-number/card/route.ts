import { contactCard, getAgentNumberPage } from "@/lib/agent-number/data"
import { getSessionTenant } from "@/lib/session"

// GET /api/agent-number/card: the signed-in person's agent number as a contact card (G6), a vCard their phone imports.

export async function GET() {
  if (!(await getSessionTenant())) return new Response(null, { status: 401 })
  const page = await getAgentNumberPage()
  if (page.state !== "ready" || !page.agent || !page.dial)
    return new Response(null, { status: 404 })
  const { card } = page.agent
  const file = `${card.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "Eve"}.vcf`
  return new Response(contactCard({ ...card, number: page.dial }), {
    headers: {
      "content-type": "text/vcard; charset=utf-8",
      "content-disposition": `attachment; filename="${encodeURIComponent(file)}"; filename*=UTF-8''${encodeURIComponent(file)}`,
      "cache-control": "private, no-store",
    },
  })
}
