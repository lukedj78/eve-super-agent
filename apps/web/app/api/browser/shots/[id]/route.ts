import { getBrowserShotImage, getDb } from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// GET /api/browser/shots/{id}: the picture of a screenshot Eve's browser took (D1, D2), for the session's person
// only. A screenshot never changes, so the browser keeps it; nobody else's cache does.

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  const tenant = await getSessionTenant()
  if (!tenant) return new Response(null, { status: 401 })
  const { id } = await params
  const image = await getBrowserShotImage(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    id
  ).catch(() => null)
  if (!image) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(image), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, max-age=86400, immutable",
      "x-content-type-options": "nosniff",
    },
  })
}
