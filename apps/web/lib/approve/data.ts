import "server-only"

import {
  getDb,
  readLoginRequest,
  schema,
  type LoginRequestRecord,
} from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { getFormatter } from "next-intl/server"

import type {
  LoginApprovalState,
  LoginRequest,
} from "@/components/screens/settings/g7-login-approval"
import { personTimeZone } from "@/lib/schedules/data"
import { getSessionCaller } from "@/lib/session"

// A sign-in Eve asks the person to approve (G7), read from its link: only for the person it was made for, and only
// while they are still in the workspace it was made in.

/** The request behind the link for the signed-in person, or null (not theirs, unknown, or they left the workspace). */
export async function loginRequestFor(
  token: string,
  userId: string,
  now: Date = new Date()
): Promise<LoginRequestRecord | null> {
  const db = getDb()
  const request = await readLoginRequest(db, token, userId, now)
  if (!request) return null
  const [membership] = await db
    .select({ id: schema.member.id })
    .from(schema.member)
    .where(
      and(
        eq(schema.member.organizationId, request.organizationId),
        eq(schema.member.userId, userId)
      )
    )
    .limit(1)
  return membership ? request : null
}

export type LoginApprovalPage = {
  request: LoginRequest
  state: LoginApprovalState
  /** When the link stops working, ms since epoch: the page counts down to it. */
  expiresAt: number
  /** The chat the request came from, or the chat page. */
  chatHref: string
}

/** null: not signed in. "missing": no request for this person behind the link. */
export async function getLoginApprovalPage(
  token: string,
  now: Date = new Date()
): Promise<LoginApprovalPage | null | "missing"> {
  const caller = await getSessionCaller()
  if (!caller) return null
  const request = await loginRequestFor(token, caller.userId, now)
  if (!request) return "missing"
  const [timeZone, format] = await Promise.all([
    personTimeZone(caller.userId),
    getFormatter(),
  ])
  const dayOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone })
  const time = format.dateTime(request.createdAt, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  })
  const requested =
    dayOf(request.createdAt) === dayOf(now)
      ? time
      : format.dateTime(request.createdAt, {
          timeZone,
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
  return {
    request: {
      site: request.site,
      account: request.account,
      reason: request.reason,
      vault: request.vault,
      source: request.source,
      chat: request.chat,
      requested,
      expiresIn: "",
    },
    state: request.state,
    expiresAt: request.expiresAt.getTime(),
    chatHref: request.chatId
      ? `/chat/${encodeURIComponent(request.chatId)}`
      : "/chat",
  }
}
