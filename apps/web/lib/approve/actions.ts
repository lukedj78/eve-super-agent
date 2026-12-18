"use server"

import { decideLoginRequest, getDb } from "@eve-super-agent/db"

import type { LoginApprovalState } from "@/components/screens/settings/g7-login-approval"
import { loginRequestFor } from "@/lib/approve/data"
import { getSessionCaller } from "@/lib/session"

/** G7: the person's answer to a sign-in request. Returns what the request is now, or null when it is not theirs. */
export async function answerLoginRequest(
  token: string,
  answer: "approved" | "denied"
): Promise<LoginApprovalState | null> {
  const caller = await getSessionCaller()
  if (!caller || (answer !== "approved" && answer !== "denied")) return null
  if (!(await loginRequestFor(String(token), caller.userId))) return null
  const decided = await decideLoginRequest(
    getDb(),
    String(token),
    caller.userId,
    answer
  )
  return decided?.state ?? null
}
