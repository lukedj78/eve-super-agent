import type { SessionAuthContext } from "eve/context"

import { channelSecret } from "./channels/people"
import {
  github,
  githubAppConfigured,
  repoToken,
  workspaceInstallation,
} from "./github-app"

// The factory's board (E16): the conversations of GitHub and Slack Eve takes part in. The channels note each message
// as it comes (someone's, then Eve's answer), keyed by the channel's own reference, which rides on the turn's auth so
// the answer finds its conversation. A reply a person writes on the board is sent on to the issue or the Slack thread
// by the agent: the board asks for it at once (POST /eve/v1/factory-work/threads/:id), a schedule sends what was missed.

export type BoardTarget =
  | { kind: "github"; repo: string; number: number }
  | { kind: "slack"; team: string; channel: string; threadTs: string }

export type BoardNote = {
  ref: string
  title: string
  place: string
  target: BoardTarget
}

/** The auth attribute that carries the conversation from the message to Eve's answer. */
export const BOARD_REF = "factory_ref"

const notes = new Map<string, BoardNote>()

/** Notes someone's message in a conversation and returns the auth that carries it to Eve's answer. */
export async function noteInbound(
  auth: SessionAuthContext,
  note: BoardNote,
  message: { author: string; text: string }
): Promise<SessionAuthContext> {
  const organizationId = auth.attributes.tenantId
  if (!process.env.DATABASE_URL || typeof organizationId !== "string")
    return auth
  try {
    const { getDb, noteFactoryMessage } = await import("@eve-super-agent/db")
    await noteFactoryMessage(getDb(), organizationId, {
      source: note.target.kind,
      ref: note.ref,
      title: note.title,
      place: note.place,
      target: note.target,
      message: {
        author: message.author,
        at: new Date().toISOString(),
        text: message.text,
      },
    })
    notes.set(note.ref, note)
    return {
      ...auth,
      attributes: { ...auth.attributes, [BOARD_REF]: note.ref },
    }
  } catch (error) {
    console.error("[board] could not note a message", error)
    return auth
  }
}

/** Notes Eve's answer in the conversation the turn came from, when it came from one. */
export async function noteAnswer(
  auth: SessionAuthContext | null | undefined,
  text: string
): Promise<void> {
  const ref = auth?.attributes[BOARD_REF]
  const organizationId = auth?.attributes.tenantId
  if (
    !process.env.DATABASE_URL ||
    typeof ref !== "string" ||
    typeof organizationId !== "string" ||
    !text.trim()
  )
    return
  try {
    const { getDb, noteFactoryMessage } = await import("@eve-super-agent/db")
    const note = notes.get(ref)
    await noteFactoryMessage(getDb(), organizationId, {
      source: ref.startsWith("slack:") ? "slack" : "github",
      ref,
      title: note?.title ?? "",
      place: note?.place ?? "",
      target: note?.target ?? targetOf(ref),
      message: {
        author: "Eve",
        agent: true,
        at: new Date().toISOString(),
        text,
      },
    })
  } catch (error) {
    console.error("[board] could not note Eve's answer", error)
  }
}

/** The target written in a reference, when the note of the message is gone (the agent restarted in between). */
function targetOf(ref: string): BoardTarget {
  const slack = /^slack:([^:]+):([^:]+):(.+)$/.exec(ref)
  if (slack)
    return {
      kind: "slack",
      team: slack[1]!,
      channel: slack[2]!,
      threadTs: slack[3]!,
    }
  const issue = /^github:(.+)#(\d+)$/.exec(ref)
  return {
    kind: "github",
    repo: issue?.[1] ?? "",
    number: Number(issue?.[2] ?? 0),
  }
}

const SLACK_API = () =>
  (process.env.SLACK_API_BASE_URL?.trim() || "https://slack.com/api").replace(
    /\/$/,
    ""
  )

/** Sends on the replies written on the board in one conversation, oldest first; how many went out. */
export async function sendBoardReplies(threadId: string): Promise<number> {
  if (!process.env.DATABASE_URL || !/^[\w-]{1,64}$/.test(threadId)) return 0
  const { findFactoryThread, getDb, markFactoryReplySent } =
    await import("@eve-super-agent/db")
  const db = getDb()
  const thread = await findFactoryThread(db, threadId)
  if (!thread?.target) return 0
  const target = thread.target
  let sent = 0
  for (const message of thread.messages) {
    if (message.sent !== false || !message.userId) continue
    const text = `${message.text}\n\n— ${message.author}, from Eve's board`
    try {
      if (target.kind === "github") {
        const installation = await workspaceInstallation(thread.organizationId)
        if (!installation || !githubAppConfigured()) return sent
        await github(
          await repoToken(installation, target.repo),
          "POST",
          `/repos/${target.repo}/issues/${target.number}/comments`,
          { body: text }
        )
      } else {
        const secret = await channelSecret("slack", thread.organizationId)
        if (!secret?.access) return sent
        const response = await fetch(`${SLACK_API()}/chat.postMessage`, {
          method: "POST",
          headers: {
            authorization: `Bearer ${secret.access}`,
            "content-type": "application/json; charset=utf-8",
          },
          body: JSON.stringify({
            channel: target.channel,
            thread_ts: target.threadTs,
            text,
          }),
          signal: AbortSignal.timeout(15_000),
        })
        const body = (await response.json().catch(() => null)) as {
          ok?: boolean
        } | null
        if (!body?.ok)
          throw new Error(`Slack did not take the reply (${response.status}).`)
      }
      await markFactoryReplySent(db, thread.id, {
        at: message.at,
        userId: message.userId,
      })
      sent++
    } catch (error) {
      console.error("[board] could not send a reply", error)
      return sent
    }
  }
  return sent
}
