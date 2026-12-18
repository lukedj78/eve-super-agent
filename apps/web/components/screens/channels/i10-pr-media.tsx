"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import {
  ChannelMock,
  ThreadMessage,
  ThreadText,
  type Speaker,
} from "./channel-parts"
import { PrHead, type PullRequestHead } from "./i5-github-pr"

// I10 · Pull request with a screenshot or narrated video (channel: github). After a change that shows on screen, Eve
// comments on its pull request with what it looked at: the page before and after at the same size, and a short
// narrated recording of the change on desktop and phone. Follows T24 (board factory: the ui-demo skill records a
// narrated video of the change). Ours: before and after sit side by side at one size, and the recording says its
// length and what it covers before anyone plays it. The board draws the pictures as neutral placeholders.

export type PrMedia = {
  pr: PullRequestHead
  eve: Speaker
  check: { time: string; text: string; viewport: string }
  video: { title: string; length: string; covers: string }
  ask: { from: Speaker; time: string; text: string }
  answer: { time: string; text: string }
}

export function PrMediaView({
  place,
  media,
  onPlay,
}: {
  place: string
  media: PrMedia
  onPlay?: () => void
}) {
  const t = useTranslations("Screens.I10")
  const { check, video, ask, answer } = media
  return (
    <ChannelMock icon="code" channel={t("channel")} place={place}>
      <PrHead pr={media.pr} />
      <ThreadMessage from={media.eve} time={check.time}>
        <ThreadText text={check.text} />
        <div className="grid grid-cols-2 gap-3">
          <Shot label={t("before")} caption={check.viewport} />
          <Shot label={t("after")} caption={check.viewport} />
        </div>
        <div className="flex items-center gap-3">
          <div className="flex aspect-video w-28 flex-none items-center justify-center rounded-sm bg-selected text-muted-foreground sm:w-40">
            <Icon name="video" />
          </div>
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="font-label">{video.title}</span>
            <span className="text-caption text-muted-foreground">
              {video.length} · {video.covers}
            </span>
          </div>
          <Button
            size="icon-sm"
            variant="outline"
            aria-label={t("play")}
            onClick={onPlay}
          >
            <Icon name="play" />
          </Button>
        </div>
      </ThreadMessage>
      <ThreadMessage from={ask.from} time={ask.time}>
        <ThreadText text={ask.text} />
      </ThreadMessage>
      <ThreadMessage from={media.eve} time={answer.time}>
        <ThreadText text={answer.text} />
      </ThreadMessage>
    </ChannelMock>
  )
}

/** A screenshot drawn as a neutral placeholder: a soft panel with the picture icon and its label. */
function Shot({ label, caption }: { label: string; caption: string }) {
  return (
    <figure className="grid min-w-0 gap-1.5">
      <div className="flex aspect-video items-center justify-center rounded-sm bg-selected text-muted-foreground">
        <Icon name="image" />
      </div>
      <figcaption className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
        <Badge size="sm" variant="secondary">
          {label}
        </Badge>
        {caption}
      </figcaption>
    </figure>
  )
}
