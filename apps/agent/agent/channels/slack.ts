import { getDb, recordChat } from "@eve-super-agent/db"
import type { SessionAuthContext } from "eve/context"
import {
  defaultSlackAuth,
  defineSlackRenderer,
  postCompletedSlackReply,
  slackChannel,
  type SlackInboundMessageContext,
  type SlackMessage,
  type SlackWorkspaceHandle,
} from "eve/channels/slack"
import { calls, deliveries } from "eve/events"

import {
  approvalOf,
  changeOf,
  codeOf,
  sourcesOf,
} from "../lib/channels/contract"
import {
  channelSecret,
  channelWorkspace,
  memberAuth,
  workspaceAuth,
} from "../lib/channels/people"
import {
  ACTION,
  approvalDetails,
  changeMessage,
  codeBar,
  sourcedReply,
} from "../lib/channels/slack-blocks"
import { watchPlan } from "../lib/channels/watch"
import { noteAnswer, noteInbound } from "../lib/factory-board"
import {
  channelLocale,
  type ChannelLocale,
  wordsFor,
} from "../lib/channels/words"
import { spokenText } from "../lib/usage"

// Slack (I1, I2, I8). Eve's Slack app is one app installed in many workspaces (H7 stores each workspace's bot token,
// sealed); a request is verified with the app's signing secret (SLACK_SIGNING_SECRET) and acts with the token of the
// workspace it came from. Eve answers a mention, a DM or a code channel only for a member of the Eve workspace that
// installed the app there, found by the email of their Slack profile, and as that member, so tools, memory and
// approvals see the same person as on the web. In a thread it reads what was said since its last reply, cites the
// documents it read (I1), stays quiet when a message is for the team (`no_reply`), asks for approval with what it
// checked, who may approve and Open in Eve (I2), and in a code channel keeps the context bar and posts each change as
// a diff with Open pull request (I8). Nothing here runs until the app's keys are on the server.

/** The web app, where Open in Eve leads: the same session's chat, where the same request waits. */
const appUrl = () => (process.env.BETTER_AUTH_URL ?? "").replace(/\/+$/, "")

type Profile = { email?: string; locale?: string }
const profiles = new Map<string, { at: number; profile: Profile }>()

/** The Slack profile's email and locale, read with the workspace's own token and kept for ten minutes. */
async function slackProfile(
  slack: SlackWorkspaceHandle,
  team: string,
  user: string
): Promise<Profile> {
  const key = `${team}:${user}`
  const cached = profiles.get(key)
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.profile
  let profile: Profile = {}
  try {
    const answer = await slack.request("users.info", {
      user,
      include_locale: true,
    })
    const found = answer.ok
      ? (answer.user as
          | {
              locale?: unknown
              is_bot?: unknown
              profile?: { email?: unknown }
            }
          | undefined)
      : undefined
    if (found && found.is_bot !== true)
      profile = {
        ...(typeof found.profile?.email === "string"
          ? { email: found.profile.email }
          : {}),
        ...(typeof found.locale === "string" ? { locale: found.locale } : {}),
      }
  } catch (error) {
    console.error(
      "[slack] could not read a profile:",
      error instanceof Error ? error.message : error
    )
  }
  if (profiles.size > 2000) profiles.clear()
  profiles.set(key, { at: Date.now(), profile })
  return profile
}

const channelNames = new Map<string, { at: number; name: string | null }>()

/**
 * A channel's name (without #), read with the workspace's own token and kept for ten minutes; null for a direct message
 * or when Slack does not say. The data role of a channel (H12) is set by its name, so Eve reads in a channel only what
 * that channel's role allows.
 */
async function slackChannelName(
  slack: SlackWorkspaceHandle,
  team: string,
  channel: string | undefined
): Promise<string | null> {
  if (!channel || channel.startsWith("D")) return null
  const key = `${team}:${channel}`
  const cached = channelNames.get(key)
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.name
  let name: string | null = null
  try {
    const answer = await slack.request("conversations.info", { channel })
    const found = answer.ok
      ? (answer.channel as { name?: unknown; is_im?: unknown } | undefined)
      : undefined
    if (found && found.is_im !== true && typeof found.name === "string")
      name = found.name
  } catch (error) {
    console.error(
      "[slack] could not read a channel:",
      error instanceof Error ? error.message : error
    )
  }
  if (channelNames.size > 2000) channelNames.clear()
  channelNames.set(key, { at: Date.now(), name })
  return name
}

/** The member a Slack person is, in the workspace that installed the app where they wrote; null for anyone else. */
async function slackMember(
  slack: SlackWorkspaceHandle,
  team: string | undefined,
  user: string | undefined,
  via: Readonly<Record<string, string | readonly string[]>> = {}
): Promise<SessionAuthContext | null> {
  if (!team || !user) return null
  const organizationId = await channelWorkspace("slack", team)
  if (!organizationId) return null
  const [profile, channelName] = await Promise.all([
    slackProfile(slack, team, user),
    slackChannelName(
      slack,
      team,
      typeof via.channel_id === "string" ? via.channel_id : undefined
    ),
  ])
  const keep = Object.fromEntries(
    Object.entries(via).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string"
    )
  )
  return memberAuth({
    channel: "slack",
    organizationId,
    email: profile.email,
    via: {
      ...keep,
      slack_team: team,
      slack_user: user,
      ...(channelName ? { slack_channel_name: channelName } : {}),
      ...(profile.locale ? { locale: profile.locale } : {}),
    },
  })
}

/** A mention, a DM or a code channel message: from a member, as them; from anyone else, a private note and no turn. */
async function fromMember(
  ctx: SlackInboundMessageContext,
  message: SlackMessage
) {
  if (!message.author || message.author.isBot || message.author.isMe)
    return null
  const team = message.installationTeamId ?? message.teamId
  const base = defaultSlackAuth(message, ctx)
  const auth = await slackMember(
    ctx.slack,
    team,
    message.author.userId,
    base?.attributes
  )
  if (auth) {
    // E16: a conversation in a channel (not a direct message) is on the factory's board, with Eve's answer once given.
    const noted =
      team && !message.channelId.startsWith("D")
        ? await noteInbound(
            auth,
            {
              ref: `slack:${team}:${message.channelId}:${message.threadTs}`,
              title: message.text
                .replace(/<@[\w]+>/g, "")
                .trim()
                .split("\n")[0]!
                .slice(0, 120),
              place: `#${(await slackChannelName(ctx.slack, team, message.channelId)) ?? message.channelId}`,
              target: {
                kind: "slack",
                team,
                channel: message.channelId,
                threadTs: message.threadTs,
              },
            },
            {
              author:
                message.author.fullName ??
                message.author.userName ??
                message.author.userId,
              text: message.text,
            }
          )
        : auth
    remember(message.ts, noted)
    return { auth: noted }
  }
  // Said once, to the person alone, so a guest of a shared channel knows why nothing comes back.
  if (!ctx.edit && team && (await channelWorkspace("slack", team))) {
    const { locale } = await slackProfile(
      ctx.slack,
      team,
      message.author.userId
    )
    await ctx.slack
      .request("chat.postEphemeral", {
        channel: message.channelId,
        user: message.author.userId,
        thread_ts: message.threadTs,
        text: wordsFor(channelLocale(locale)).notMember,
      })
      .catch(() => undefined)
  }
  return null
}

// What the synchronous card renderers need from the turn (its person's language, its session), noted by the event
// handlers that run before them. Kept small: a missing note only means English and no Open in Eve.
type Note = { locale: ChannelLocale; sessionId?: string }
const notes = new Map<string, Note>()
function note(key: string | undefined, value: Note) {
  if (!key) return
  if (notes.size > 5000) notes.clear()
  notes.set(key, value)
}
function remember(ts: string, auth: SessionAuthContext) {
  note(`message:${ts}`, { locale: channelLocale(auth.attributes.locale) })
}
const noteOf = (ctx: {
  session: { id: string; auth: { current: SessionAuthContext | null } }
}): Note => ({
  locale: channelLocale(ctx.session.auth.current?.attributes.locale),
  sessionId: ctx.session.id,
})

const last = <T>(items: readonly (T | null)[]): T | null =>
  items.filter((item): item is T => item !== null).at(-1) ?? null

const eveSlack = defineSlackRenderer({
  events: {
    async "turn.started"(event, ctx, next) {
      note(`turn:${event.scope?.turnId ?? ""}`, noteOf(ctx))
      await next()
    },
    async "interaction.opened"(event, ctx, next) {
      note(`interaction:${event.data.interactionId}`, noteOf(ctx))
      await next()
    },
    async "content.completed"(event, ctx, next) {
      const { kind, phase, value } = event.data
      const turnId = event.scope?.turnId
      if (
        phase !== "reply" ||
        kind !== "text" ||
        typeof value !== "string" ||
        !turnId
      )
        return next()
      const words = wordsFor(noteOf(ctx).locale)
      const outputs = calls(ctx.view, { kind: "tool", turnId }).map(
        (call) => call.output
      )
      // I1: the reply with the documents it read under it, numbered as it cites them.
      const sources = sourcesOf(outputs)
      if (sources.length > 0)
        await postCompletedSlackReply(
          ctx.channel,
          sourcedReply(value, sources, words)
        )
      else await next()
      // I8: the change the turn made, as a diff with Open pull request.
      const change = last(outputs.map(changeOf))
      if (change)
        await ctx.channel.thread
          .post(changeMessage(change, words))
          .catch((error: unknown) =>
            console.error(
              "[slack] could not post a change:",
              error instanceof Error ? error.message : error
            )
          )
      // E16: Eve's answer in the conversation on the factory's board.
      ctx.waitUntil(noteAnswer(ctx.session.auth.current, value))
      // B17: the conversation joins the person's chats, marked as Slack.
      const caller = ctx.session.auth.current
      const tenantId = caller?.attributes.tenantId
      if (
        process.env.DATABASE_URL &&
        caller?.principalType === "user" &&
        typeof tenantId === "string"
      ) {
        const first = deliveries(ctx.view)
          .flatMap((delivery) => delivery.parts ?? [])
          .find((part) => part.kind === "text")
        ctx.waitUntil(
          recordChat(getDb(), tenantId, caller.principalId, ctx.session.id, {
            // What the person wrote, without the envelope the model reads it in.
            title:
              first && "text" in first
                ? spokenText(String(first.text)).slice(0, 120)
                : "",
            sent: true,
            channel: "slack",
          })
        )
      }
    },
  },
  // I8: the code channel's context bar sits over the turn's work, from the latest call that says where it stands.
  taskCard(card, next) {
    const rendered = next(card)
    const code = last(card.calls.map((call) => codeOf(call.output)))
    if (!code) return rendered
    const words = wordsFor(notes.get(`turn:${card.turnId}`)?.locale ?? "en")
    const bar = codeBar(code, words)
    return rendered
      ? { ...rendered, blocks: [bar, ...rendered.blocks] }
      : { blocks: [bar], text: `${code.repo} · ${code.branch}` }
  },
  // I2: what Eve will do, the facts it checked, who may approve and until when, and Open in Eve, over the buttons.
  interactionCard(card, next) {
    const parts = next(card)
    const ask = approvalOf(card.interaction.call?.input)
    if (!ask || card.interaction.status !== "open") return parts
    const known = notes.get(`interaction:${card.interaction.interactionId}`)
    const base = appUrl()
    const openUrl =
      base && known?.sessionId
        ? `${base}/s/${encodeURIComponent(known.sessionId)}`
        : null
    return {
      ...parts,
      details: approvalDetails(ask, wordsFor(known?.locale ?? "en"), openUrl),
    }
  },
})

export default slackChannel({
  credentials: {
    // One token per workspace that installed the app (H7); a request from anywhere else is refused.
    botToken: async ({ teamId }) => {
      const organizationId = await channelWorkspace("slack", teamId)
      const secret = organizationId
        ? await channelSecret("slack", organizationId)
        : null
      if (!secret?.access)
        throw new Error("This Slack workspace is not connected to Eve.")
      return secret.access
    },
  },
  ...(process.env.SLACK_API_BASE_URL
    ? { api: { apiBaseUrl: process.env.SLACK_API_BASE_URL } }
    : {}),
  botName: "Eve",
  threadContext: { since: "last-agent-reply" },
  codeChannels: true,
  renderers: [eveSlack],
  onAppMention: fromMember,
  onDirectMessage: fromMember,
  // Every other message: a code channel's goes to the member as before (I8); one in a watched channel (H10), even from
  // an alerting bot, starts the runbook as the workspace, as far as the channel lets Eve go; anything else is ignored.
  async onMessage(ctx, message) {
    if (ctx.slack.codeChannel) return fromMember(ctx, message)
    if (ctx.edit) return null
    const team = message.installationTeamId ?? message.teamId
    const organizationId = await channelWorkspace("slack", team)
    if (!team || !organizationId) return null
    const name = await slackChannelName(ctx.slack, team, message.channelId)
    if (!name) return null
    // A reply in an alert's thread counts only once Eve is in that thread (it resolves, someone asks a follow-up).
    if (message.threadTs && message.threadTs !== message.ts)
      if (!(await ctx.isSubscribed())) return null
    const plan = await watchPlan(organizationId, name)
    if (!plan) return null
    return {
      auth: workspaceAuth({
        channel: "slack",
        organizationId,
        who: `watch:${name}`,
        via: {
          slack_team: team,
          slack_channel_name: name,
          watch_mode: plan.mode,
        },
      }),
      status: "deferred",
      guidance: plan.guidance,
    }
  },
  // A click answers a request only from a member of the same workspace, as that member.
  async onAnswers(ctx, submission) {
    const auth = await slackMember(
      ctx.slack,
      ctx.slack.teamId,
      submission.user.id,
      ctx.defaultAuth.attributes
    )
    return auth ? { auth } : null
  },
  async onStop(ctx, event) {
    const auth = await slackMember(
      ctx.slack,
      event.installationTeamId ?? event.teamId,
      event.userId,
      ctx.defaultAuth?.attributes
    )
    return auth ? { auth } : null
  },
  // I8: Open pull request asks Eve, in the same session, as the member who clicked.
  async onInteraction(action, ctx) {
    if (action.actionId !== ACTION.openPr) return
    const auth = await slackMember(ctx.slack, ctx.slack.teamId, action.user.id)
    if (!auth) return
    await ctx.send(wordsFor(channelLocale(auth.attributes.locale)).openPrAsk, {
      auth,
    })
  },
})
