import { getDb, readLibraryFile } from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// GET /api/library/{id}: a library file's bytes (F7), when the session's person can see it in the workspace the
// session is active in; not found otherwise, whatever the id. `?inline=1` opens it in the browser for the formats that
// cannot run anything (images other than SVG, PDF, plain text, video); everything else is downloaded.

const INLINE = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
  "video/mp4",
  "video/webm",
])

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const tenant = await getSessionTenant()
  if (!tenant) return new Response(null, { status: 401 })
  const file = await readLibraryFile(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    (await params).id
  )
  if (!file) return new Response(null, { status: 404 })
  const inline =
    new URL(request.url).searchParams.get("inline") === "1" &&
    INLINE.has(file.mimeType)
  const name = encodeURIComponent(file.name)
  return new Response(file.bytes as BodyInit, {
    headers: {
      "content-type": file.mimeType,
      "content-length": String(file.bytes.byteLength),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${name}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  })
}
