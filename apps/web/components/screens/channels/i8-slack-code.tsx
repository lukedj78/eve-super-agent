"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
} from "@eve-super-agent/ui/components/item"

import {
  ChannelMock,
  ThreadActions,
  ThreadMessage,
  ThreadText,
  type Speaker,
} from "./channel-parts"

// I8 · Slack code channel: context bar and diff (channel: slack). A channel opened for one change: a bar at the top
// keeps the repository, the branch, the files touched and where the work stands, and Eve answers requests with the
// diff it made, then offers to open the pull request. Follows T11 (code channel with context bar and diff, status
// updated as it works). Ours: the diff is our code block with its added and removed lines marked, the status uses our state
// colours, and opening the pull request is the one main action.

export type DiffLine = { kind: "context" | "added" | "removed"; text: string }

export type CodeChannel = {
  context: {
    repo: string
    branch: string
    files: number
    behind: number
    status: "working" | "passing" | "failing"
  }
  ask: { from: Speaker; time: string; text: string }
  eve: Speaker
  change: {
    time: string
    text: string
    file: string
    added: number
    removed: number
    lines: readonly DiffLine[]
  }
}

export function SlackCodeView({
  place,
  channel,
  onOpenPr,
  onFullDiff,
}: {
  place: string
  channel: CodeChannel
  onOpenPr?: () => void
  onFullDiff?: () => void
}) {
  const t = useTranslations("Screens.I8")
  const { context, ask, change } = channel
  const tone =
    context.status === "passing"
      ? "success"
      : context.status === "failing"
        ? "destructive"
        : "info"
  return (
    <ChannelMock icon="code-xml" channel={t("channel")} place={place}>
      <Item size="xs" variant="muted">
        <ItemMedia>
          <Icon name="code" />
        </ItemMedia>
        <ItemContent>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{context.repo}</Badge>
            <Badge variant="outline">{context.branch}</Badge>
            <span className="text-caption text-muted-foreground">
              {t("files", { count: context.files })} ·{" "}
              {t("behind", { count: context.behind })}
            </span>
          </div>
        </ItemContent>
        <ItemActions>
          <Badge variant={tone}>{t(`status.${context.status}`)}</Badge>
        </ItemActions>
      </Item>
      <ThreadMessage from={ask.from} time={ask.time}>
        <ThreadText text={ask.text} />
      </ThreadMessage>
      <ThreadMessage from={channel.eve} time={change.time}>
        <ThreadText text={change.text} />
        <CodeBlock size="sm">
          <CodeBlockHeader>
            <CodeBlockTitle>{change.file}</CodeBlockTitle>
            <span className="ms-auto flex-none text-caption">
              {t("lines", { added: change.added, removed: change.removed })}
            </span>
          </CodeBlockHeader>
          {/* No split numbers: under reduced motion the line's ::before takes a grid cell and breaks the split diff
              (a CodeBlockLine defect, reported); the marks + and − carry the diff. */}
          <CodeBlockContent>
            {change.lines.map((line, i) => (
              <CodeBlockLine
                key={i}
                variant={line.kind === "context" ? "default" : line.kind}
              >
                {line.text}
              </CodeBlockLine>
            ))}
          </CodeBlockContent>
        </CodeBlock>
        <ThreadActions>
          <Button size="sm" onClick={onOpenPr}>
            {t("openPr")}
          </Button>
          <Button size="sm" variant="outline" onClick={onFullDiff}>
            {t("fullDiff")}
          </Button>
        </ThreadActions>
      </ThreadMessage>
    </ChannelMock>
  )
}
