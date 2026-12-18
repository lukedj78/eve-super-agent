"use server"

import {
  countApiRequest,
  getDb,
  statisticsOf,
  type Statistics,
} from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// The service page's try (E12): the statistics of a list of numbers, counted as a call the workspace's API answered.

export async function computeStatistics(
  values: string
): Promise<{ ok: true; result: Statistics } | { ok: false; error: string }> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "signedOut" }
  const numbers = String(values ?? "")
    .split(/[,;\s]+/)
    .filter(Boolean)
    .map((part) => Number(part))
  const result = statisticsOf(numbers)
  if (!result) return { ok: false, error: "numbers" }
  await countApiRequest(getDb(), tenant.organizationId)
  return { ok: true, result }
}
