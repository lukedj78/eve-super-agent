"use server"

import { decideLoginRequest, getDb } from "@eve-super-agent/db"

import type { LoginApprovalState } from "@/components/screens/settings/g7-login-approval"
import { loginRequestFor } from "@/lib/approve/data"
import { tellEve } from "@/lib/browser-session/tell-eve"
import { getSessionCaller } from "@/lib/session"

/**
 * G7: the person's answer to a sign-in request. Returns what the request is now, or null when it is not theirs. A
 * request Eve's browser made from a chat tells Eve there, with the page's words (`say`, in the person's language).
 */
export async function answerLoginRequest(
  token: string,
  answer: "approved" | "denied",
  say?: string
): Promise<LoginApprovalState | null> {
  const caller = await getSessionCaller()
  if (!caller || (answer !== "approved" && answer !== "denied")) return null
  const request = await loginRequestFor(String(token), caller.userId)
  if (!request) return null
  const decided = await decideLoginRequest(
    getDb(),
    String(token),
    caller.userId,
    answer
  )
  if (
    decided?.state === answer &&
    request.state === "waiting" &&
    request.chatId &&
    typeof say === "string" &&
    say.trim()
  )
    await tellEve(request.chatId, say.trim().slice(0, 500))
  return decided?.state ?? null
}
