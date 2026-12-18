import "server-only"

import { getBrand, getDb, type BrandRecord } from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// What the brand context page reads (F8): the workspace's document, its versions and the change Eve proposes, read
// again for this request from the workspace the session is active in.

export type BrandPage = {
  brand: BrandRecord | null
  /** Owners and admins write it; members read it. */
  canEdit: boolean
}

export async function getBrandPage(): Promise<BrandPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  return {
    brand: await getBrand(getDb(), tenant.organizationId),
    canEdit: tenant.role === "owner" || tenant.role === "admin",
  }
}
