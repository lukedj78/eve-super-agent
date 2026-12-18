import type { ApprovalAsk, CodeChange, CodeContext, Source } from "./contract"
import { type ChannelWords, slackDate } from "./words"

// What Eve posts in Slack beside the model's words (I1, I2, I8), as Block Kit: the sources under an answer, the details
// of an approval with who may approve and Open in Eve, the context bar of a code channel and the diff of a change. Pure
// functions of the contract's shapes, so they are tested without Slack; slack.ts decides when each is posted.

export type Block = Record<string, unknown>
export type SlackMessage = { blocks: Block[]; text: string }

/** Text a person or a tool wrote, made safe for Slack's mrkdwn (its three control characters). */
export const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const link = (url: string, label: string) =>
  `<${url.replace(/[|<>]/g, encodeURIComponent)}|${escape(label).replace(/\|/g, "¦")}>`

const mrkdwn = (value: string) => ({ type: "mrkdwn", text: value })

/** Action ids of Eve's own buttons, kept apart from eve's `eve_input:` controls so clicks reach `onInteraction`. */
export const ACTION = {
  open: "eve_app:open",
  openPr: "eve_app:open_pr",
} as const

/** I1: the documents an answer read, numbered as the answer cites them, each pointing at the document. */
export function sourcesBlock(
  sources: readonly Source[],
  words: ChannelWords
): Block {
  const lines = sources.map(
    (source) =>
      `${source.n}. ${source.url ? link(source.url, source.title) : escape(source.title)} · ${escape(source.where)}`
  )
  return {
    type: "context",
    elements: [mrkdwn([`*${words.sources}*`, ...lines].join("\n"))],
  }
}

/** I1: the answer as Slack's own Markdown with its sources under it; `markdown` is what eve falls back to. */
export function sourcedReply(
  markdown: string,
  sources: readonly Source[],
  words: ChannelWords
): { blocks: Block[]; markdown: string; text: string } {
  return {
    blocks: [
      { type: "markdown", text: markdown },
      sourcesBlock(sources, words),
    ],
    markdown,
    text: markdown,
  }
}

/**
 * I2: what Eve will do, the facts it checked, who may approve and until when, and Open in Eve, which leads to the same
 * request on the web. It is the details message eve posts above its Approve and Reject buttons, and removes once decided.
 */
export function approvalDetails(
  ask: ApprovalAsk,
  words: ChannelWords,
  openUrl: string | null
): SlackMessage {
  const blocks: Block[] = [
    { type: "section", text: mrkdwn(`*${escape(ask.title)}*`) },
  ]
  if (ask.details.length > 0)
    blocks.push({
      type: "section",
      fields: ask.details.map((detail) =>
        mrkdwn(`*${escape(detail.label)}*\n${escape(detail.value)}`)
      ),
    })
  const who = [words.approvers(escape(ask.approvers))]
  if (ask.expiresAt)
    who.push(
      words.expires(
        slackDate(
          ask.expiresAt,
          `${new Date(ask.expiresAt).toISOString().slice(0, 16).replace("T", " ")} UTC`
        )
      )
    )
  blocks.push({ type: "context", elements: [mrkdwn(who.join(" "))] })
  if (openUrl)
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          action_id: ACTION.open,
          text: { type: "plain_text", text: words.open },
          url: openUrl,
        },
      ],
    })
  return { blocks, text: ask.title }
}

/** I8: the code channel's context bar: the repository, the branch, what changed, how far behind, and its tests. */
export function codeBar(code: CodeContext, words: ChannelWords): Block {
  const parts = [
    `*${escape(code.repo)}*`,
    `\`${escape(code.branch)}\``,
    words.filesChanged(code.files),
    ...(code.behind > 0 ? [words.behind(code.behind)] : []),
    words.status[code.status],
  ]
  return { type: "context", elements: [mrkdwn(parts.join(" · "))] }
}

const MARK = { context: " ", added: "+", removed: "-" } as const

/** I8: a change as a diff, its file and line counts over it, then Open pull request (the one main action). */
export function changeMessage(
  change: CodeChange,
  words: ChannelWords
): SlackMessage {
  const diff = change.lines
    .map((line) => `${MARK[line.kind]} ${line.text.replace(/```/g, "ʼʼʼ")}`)
    .join("\n")
  const actions: Block[] = [
    {
      type: "button",
      action_id: ACTION.openPr,
      style: "primary",
      text: { type: "plain_text", text: words.openPr },
      value: change.file.slice(0, 2000),
    },
  ]
  if (change.fullDiffUrl)
    actions.push({
      type: "button",
      action_id: ACTION.open,
      text: { type: "plain_text", text: words.fullDiff },
      url: change.fullDiffUrl,
    })
  return {
    blocks: [
      {
        type: "context",
        elements: [
          mrkdwn(
            `\`${escape(change.file)}\` · +${change.added} −${change.removed}`
          ),
        ],
      },
      { type: "markdown", text: `\`\`\`diff\n${diff}\n\`\`\`` },
      { type: "actions", elements: actions },
    ],
    text: `${change.file} +${change.added} −${change.removed}`,
  }
}
