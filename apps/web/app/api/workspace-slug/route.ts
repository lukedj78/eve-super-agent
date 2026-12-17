import { getDb, schema } from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { slugify } from "@/lib/slug"

// Sign-up asks, before it sends a code, whether the workspace address is free: an account made and then refused its
// workspace would be a dead end. Answers the address and, when it is taken, the first free one ("acme-studio-2").
// It only says whether an address exists, which the workspace's own URL would too; no personal data.
export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name") ?? ""
  const slug = slugify(name)
  if (slug.length < 2) return NextResponse.json({ slug, available: false, suggestion: null }, { status: 400 })
  const db = getDb()
  const taken = async (candidate: string) =>
    (await db.select({ id: schema.organization.id }).from(schema.organization).where(eq(schema.organization.slug, candidate)).limit(1)).length > 0
  if (!(await taken(slug))) return NextResponse.json({ slug, available: true, suggestion: null })
  for (let n = 2; n < 50; n++) {
    const candidate = `${slug}-${n}`
    if (!(await taken(candidate))) return NextResponse.json({ slug, available: false, suggestion: candidate })
  }
  return NextResponse.json({ slug, available: false, suggestion: null })
}
