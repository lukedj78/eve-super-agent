import type { SessionAuthContext } from "eve/context"
import { githubChannel, type GitHubInboundContext } from "eve/channels/github"
import { calls } from "eve/events"

import { mediaOf, quoteOf, summaryOf } from "../lib/channels/contract"
import {
  mediaComment,
  quoteBlock,
  summaryComment,
} from "../lib/channels/github-markdown"
import {
  channelWorkspace,
  memberAuth,
  workspaceAuth,
} from "../lib/channels/people"
import { noteAnswer, noteInbound } from "../lib/factory-board"
import { codeReady, runBrief } from "../lib/factory-work"

// GitHub (I5, I10). Eve's GitHub App is installed on a workspace's account from H7, which keeps the installation id the
// channel finds the workspace by. When a pull request opens (or leaves draft), Eve comments its summary: what changes,
// the risk and how it checked it (I5). Mentioned in a comment by the repository's owners, members or collaborators, it
// answers, quoting the code it read; a mention from anyone else gets nothing (I5). After a change that shows on screen
// it comments the page before and after and the recording (I10). A person who connected their GitHub account in G2 is
// that member of the workspace; anyone else acts for the workspace, without a member's tools. Nothing here runs until
// the App's keys are on the server (GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY, GITHUB_WEBHOOK_SECRET, GITHUB_APP_SLUG).

/** Who may mention Eve: the repository's own people, as GitHub tells it on the comment. */
const TRUSTED = new Set(["OWNER", "MEMBER", "COLLABORATOR"])

const SUMMARY = [
  "A pull request just opened. Read its changes, then give its summary with the `pull_request_summary` tool:",
  "what changes and how much in a few short points, the risk of merging it, and how you checked it.",
  "Then reply in one short line; the summary is posted for you.",
].join(" ")

const ANSWER = [
  "Answer the question with the line of code that proves it: name the file and the lines,",
  "and quote them in a fenced code block.",
].join(" ")

/** The label that hands an issue to the factory (E5). */
const FACTORY_LABEL = "eve"

const botName = () => process.env.GITHUB_APP_SLUG?.trim() || "eve"
const mentions = (body: string) =>
  new RegExp(`(^|[^\\w@])@${botName().replace(/[^\w-]/g, "")}\\b`, "i").test(
    body
  )

/** The person, as the member who connected this GitHub login, or the workspace itself; null where Eve isn't installed. */
async function githubCaller(
  ctx: GitHubInboundContext,
  login: string
): Promise<SessionAuthContext | null> {
  const organizationId = await channelWorkspace(
    "github",
    ctx.github.installationId === undefined
      ? undefined
      : String(ctx.github.installationId)
  )
  if (!organizationId) return null
  const via = { github_login: login, repository: ctx.repository.fullName }
  return (
    (await memberAuth({
      channel: "github",
      organizationId,
      account: { service: "github", name: login },
      via,
    })) ?? workspaceAuth({ channel: "github", organizationId, who: login, via })
  )
}

/** GitHub caps a comment at 65,536 characters; a longer reply goes in parts, cut between lines. */
function parts(body: string, size = 60_000): string[] {
  const out: string[] = []
  let rest = body
  while (rest.length > size) {
    const cut = rest.lastIndexOf("\n", size)
    const at = cut > size / 2 ? cut : size
    out.push(rest.slice(0, at))
    rest = rest.slice(at).replace(/^\n/, "")
  }
  return rest ? [...out, rest] : out
}

/** A conversation's title from the comment that started it: its first line, without the mention. */
const firstLine = (body: string) =>
  body
    .replace(/@[\w-]+(\[bot\])?/g, "")
    .trim()
    .split("\n")[0]!
    .slice(0, 120)

const last = <T>(items: readonly (T | null)[]): T | null =>
  items.filter((item): item is T => item !== null).at(-1) ?? null

/**
 * A pull request closed on a repository of the factory (E15): the factory counts it merged or closed, and when it was
 * Eve's setup pull request, the repository becomes active (merged) or its setup failed (closed without merging).
 */
async function pullRequestClosed(
  ctx: GitHubInboundContext,
  number: number,
  raw: { merged?: unknown }
) {
  if (!process.env.DATABASE_URL) return
  const organizationId = await channelWorkspace(
    "github",
    ctx.github.installationId === undefined
      ? undefined
      : String(ctx.github.installationId)
  )
  if (!organizationId) return
  const { closeFactoryPullRequest, getDb, getFactoryRepo, recordRepoSetup } =
    await import("@eve-super-agent/db")
  const db = getDb()
  const repo = await getFactoryRepo(db, organizationId, ctx.repository.fullName)
  if (!repo) return
  const merged = raw.merged === true
  await closeFactoryPullRequest(db, organizationId, {
    repo: repo.name,
    number,
    merged,
  })
  if (repo.state === "onboarding" && repo.setupPullRequest === number)
    await recordRepoSetup(db, organizationId, repo.name, {
      state: merged ? "active" : "failed",
    })
}

export default githubChannel({
  botName: () => botName(),
  ...(process.env.GITHUB_API_BASE_URL
    ? { api: { apiBaseUrl: process.env.GITHUB_API_BASE_URL } }
    : {}),
  async onComment(ctx, comment) {
    const author = comment.author
    if (!author || author.type === "Bot" || !mentions(comment.body)) return null
    if (!TRUSTED.has(String(comment.raw.author_association ?? ""))) return null
    const auth = await githubCaller(ctx, author.login)
    if (!auth) return null
    // E16: the conversation on the factory's board, with this comment and, once the turn ends, Eve's answer.
    const number =
      ctx.conversation.issueNumber ?? ctx.conversation.pullRequestNumber
    const repo = ctx.repository.fullName
    const noted = number
      ? await noteInbound(
          auth,
          {
            ref: `github:${repo}#${number}`,
            title: firstLine(comment.body),
            place: `${repo}#${number}`,
            target: { kind: "github", repo, number },
          },
          { author: author.login, text: comment.body }
        )
      : auth
    return { auth: noted, context: [ANSWER] }
  },
  // E5: an issue labelled "eve" by a member of the workspace, on a repository active in the factory, starts a run that
  // goes through the five stations as that member. The run's turns answer on the issue too.
  async onIssue(ctx, issue) {
    if (issue.action !== "labeled" && issue.action !== "opened") return null
    const labels = Array.isArray(issue.raw.labels) ? issue.raw.labels : []
    const labelled = labels.some(
      (label) =>
        typeof label === "object" &&
        label !== null &&
        !Array.isArray(label) &&
        String(label.name ?? "").toLowerCase() === FACTORY_LABEL
    )
    if (!labelled || ctx.sender.type === "Bot" || !process.env.DATABASE_URL)
      return null
    const organizationId = await channelWorkspace(
      "github",
      ctx.github.installationId === undefined
        ? undefined
        : String(ctx.github.installationId)
    )
    if (!organizationId || !(await codeReady(organizationId))) return null
    const auth = await memberAuth({
      channel: "github",
      organizationId,
      account: { service: "github", name: ctx.sender.login },
      via: {
        github_login: ctx.sender.login,
        repository: ctx.repository.fullName,
      },
    })
    if (!auth) return null
    const { getDb, getFactoryRepo, startFactoryRun } =
      await import("@eve-super-agent/db")
    const db = getDb()
    const repo = await getFactoryRepo(db, organizationId, ctx.repository.fullName)
    if (repo?.state !== "active") return null
    const title = String(issue.raw.title ?? "").slice(0, 300) || "Untitled"
    const id = await startFactoryRun(db, organizationId, {
      repo: repo.name,
      number: issue.issueNumber,
      title,
      source: "GitHub",
      startedBy: auth.principalId,
    })
    if (!id) return null
    return {
      auth,
      context: [
        runBrief({ id, repo: repo.name, number: issue.issueNumber, title }),
        "Start with the classifier. Reply on the issue in one short line about what you are doing.",
      ],
      title: `#${issue.issueNumber} ${title}`,
    }
  },
  async onPullRequest(ctx, pullRequest) {
    if (pullRequest.action === "closed") {
      await pullRequestClosed(ctx, pullRequest.pullRequestNumber, pullRequest.raw)
      return null
    }
    if (
      pullRequest.action !== "opened" &&
      pullRequest.action !== "ready_for_review"
    )
      return null
    const draft = (
      pullRequest.raw.pull_request as { draft?: unknown } | undefined
    )?.draft
    if (draft === true || ctx.sender.type === "Bot") return null
    const auth = await githubCaller(ctx, ctx.sender.login)
    return auth
      ? {
          auth,
          context: [SUMMARY],
          title: `Summary of #${pullRequest.pullRequestNumber}`,
        }
      : null
  },
  events: {
    // The reply, with what the turn's tools said: the summary in place of the model's line (I5), the code it quoted
    // (I5), the change's pictures and recording (I10).
    async "content.completed"(event, ctx) {
      const { kind, phase, value } = event.data
      const turnId = event.scope?.turnId
      if (phase !== "reply" || kind !== "text" || typeof value !== "string")
        return
      const found = turnId
        ? calls(ctx.view, { kind: "tool", turnId }).flatMap((call) => [
            call.output,
          ])
        : []
      const summary = last(found.map(summaryOf))
      const quote = last(found.map(quoteOf))
      const media = last(found.map(mediaOf))
      const body = [
        summary ? summaryComment(summary) : value.trim(),
        ...(quote ? [quoteBlock(quote)] : []),
        ...(media ? [mediaComment(media)] : []),
      ]
        .filter(Boolean)
        .join("\n\n")
      for (const part of parts(body)) await ctx.channel.thread.post(part)
      await noteAnswer(ctx.session.auth.current, body)
    },
  },
})
