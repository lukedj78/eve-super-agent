"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Typeset } from "@eve-super-agent/ui/components/typography"

import {
  ChannelMock,
  ThreadMessage,
  ThreadNote,
  ThreadText,
  type Speaker,
} from "./channel-parts"

// I5 · GitHub PR summary and mention reply (channel: github). When a pull request opens, Eve comments a summary: what
// changes, how much, what it checked and the risk. Mentioned in a comment, it answers with the line of code that
// proves it; a mention from someone outside the repository gets no answer. Follows T13 (PR summary and comment
// mentions), T12 (reviewer station) and T11 (answers only owners, members and collaborators). Ours: the summary always
// states the risk and how it was checked, and the reply quotes the code it read.

export type PullRequestHead = {
  number: number
  title: string
  author: string
  commits: number
  base: string
  branch: string
}

export type GithubPrThread = {
  pr: PullRequestHead
  eve: Speaker
  summary: {
    time: string
    points: readonly string[]
    risk: "low" | "medium" | "high"
    checked: string
  }
  question: { from: Speaker; time: string; text: string }
  answer: {
    time: string
    text: string
    file: string
    startLine: number
    lines: readonly string[]
    highlight: number
  }
  outside: { from: Speaker; time: string; text: string }
}

export function PrHead({ pr }: { pr: PullRequestHead }) {
  const t = useTranslations("Screens.I5")
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="success">
          <Icon name="circle-dashed" />
          {t("open")}
        </Badge>
        <span className="min-w-0 font-label">
          {pr.title} <span className="text-muted-foreground">#{pr.number}</span>
        </span>
      </div>
      <span className="text-caption text-muted-foreground">
        {t("wantsToMerge", {
          author: pr.author,
          commits: pr.commits,
          base: pr.base,
          branch: pr.branch,
        })}
      </span>
    </div>
  )
}

export function GithubPrView({
  place,
  thread,
}: {
  place: string
  thread: GithubPrThread
}) {
  const t = useTranslations("Screens.I5")
  const { summary, question, answer, outside } = thread
  const risk =
    summary.risk === "low"
      ? "success"
      : summary.risk === "medium"
        ? "warning"
        : "destructive"
  return (
    <ChannelMock icon="code" channel={t("channel")} place={place}>
      <PrHead pr={thread.pr} />
      <ThreadMessage from={thread.eve} time={summary.time}>
        <ThreadText text={t("summary")} />
        <Typeset preset="chat">
          <ul className="list-disc">
            {summary.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </Typeset>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={risk}>{t(`risk.${summary.risk}`)}</Badge>
          <Badge variant="secondary">
            <Icon name="circle-check" />
            {summary.checked}
          </Badge>
        </div>
      </ThreadMessage>
      <ThreadMessage from={question.from} time={question.time}>
        <ThreadText text={question.text} />
      </ThreadMessage>
      <ThreadMessage from={thread.eve} time={answer.time}>
        <ThreadText text={answer.text} />
        <CodeBlock size="sm">
          <CodeBlockHeader>
            <CodeBlockTitle>{answer.file}</CodeBlockTitle>
          </CodeBlockHeader>
          <CodeBlockContent lineNumbers startLine={answer.startLine}>
            {answer.lines.map((line, i) => (
              <CodeBlockLine
                key={i}
                variant={
                  answer.startLine + i === answer.highlight
                    ? "highlighted"
                    : "default"
                }
              >
                {line}
              </CodeBlockLine>
            ))}
          </CodeBlockContent>
        </CodeBlock>
      </ThreadMessage>
      <ThreadMessage from={outside.from} time={outside.time}>
        <ThreadText text={outside.text} />
      </ThreadMessage>
      <ThreadNote icon="shield-check">{t("outsideNote")}</ThreadNote>
    </ChannelMock>
  )
}
