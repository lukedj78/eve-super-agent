import type { ChangeMedia, CodeQuote, PullRequestSummary } from "./contract"

// What Eve comments on GitHub beside the model's words (I5, I10), as GitHub Markdown: a pull request's summary with
// its risk and how it was checked, the code an answer rests on, and the change's pictures and recording. GitHub has no
// language of its own to follow, so the words are the boards' English. Pure functions, tested without GitHub.

/** Text a tool wrote, kept from becoming markup: no HTML, no mention, no table break. */
export const plain = (value: string) =>
  value
    .replace(/[<>]/g, (c) => (c === "<" ? "&lt;" : "&gt;"))
    .replace(/@(?=\w)/g, "@\u200b")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")

const RISK = { low: "Risk: low", medium: "Risk: medium", high: "Risk: high" }

/** I5: the summary of a pull request, its points, then the risk and how Eve checked it, always both. */
export function summaryComment(summary: PullRequestSummary): string {
  return [
    "**Summary of this pull request**",
    "",
    ...summary.points.map((point) => `- ${plain(point)}`),
    "",
    `**${RISK[summary.risk]}** · ${plain(summary.checked)}`,
  ].join("\n")
}

const fence = (lines: readonly string[]) => {
  const longest = Math.max(
    2,
    ...lines.map((line) => /`+/.exec(line)?.[0].length ?? 0)
  )
  return "`".repeat(longest + 1)
}

/** I5: the code an answer rests on, its file and lines as a link, then the lines themselves. */
export function quoteBlock(quote: CodeQuote): string {
  const end = quote.startLine + quote.lines.length - 1
  const where = `\`${plain(quote.file)}\` lines ${quote.startLine}–${end}`
  const head = quote.url ? `[${where}](${quote.url})` : where
  const mark = fence(quote.lines)
  return [head, "", mark, ...quote.lines, mark].join("\n")
}

/** I10: before and after side by side at one size, then the recording with its length and what it covers. */
export function mediaComment(media: ChangeMedia): string {
  const rows = [
    "| Before | After |",
    "| --- | --- |",
    `| ![Before](${media.before}) | ![After](${media.after}) |`,
    "",
    `<sub>${plain(media.viewport)}</sub>`,
  ]
  if (media.video)
    rows.push(
      "",
      `**[Play the walkthrough](${media.video.url})** · ${plain(media.video.title)} · ${plain(media.video.length)} · ${plain(media.video.covers)}`
    )
  return rows.join("\n")
}
