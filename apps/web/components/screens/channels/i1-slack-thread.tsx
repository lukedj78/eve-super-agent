"use client"

import { useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"

import {
  ChannelMock,
  ThreadMessage,
  ThreadNote,
  ThreadText,
  type CitedText,
  type Speaker,
} from "./channel-parts"

// I1 · Slack thread with citations and no-reply (channel: slack). Eve answers a mention in a team thread with the
// sources it read, numbered in the text and listed under the answer, and stays quiet on a message meant for the team.
// Follows T1 (Slack starter: Eve answers in the thread it was mentioned in) and T9 (company brain: answers from the
// workspace's documents). Ours: the citations are numbered and point at the document, and the no-reply is shown to
// the board as a note, since in the real channel nothing is posted.

export type ThreadSource = { n: number; title: string; where: string }

export type SlackThreadEntry =
  | {
      kind: "message"
      id: string
      from: Speaker
      time: string
      text: CitedText
      sources?: readonly ThreadSource[]
    }
  | { kind: "quiet"; id: string }

export function SlackThreadView({
  place,
  entries,
}: {
  /** The channel and the thread, in words: "#acme-ops · thread". */
  place: string
  entries: readonly SlackThreadEntry[]
}) {
  const t = useTranslations("Screens.I1")
  return (
    <ChannelMock
      icon="message-square-text"
      channel={t("channel")}
      place={place}
    >
      {entries.map((entry) =>
        entry.kind === "quiet" ? (
          <ThreadNote key={entry.id} icon="eye">
            {t("quiet")}
          </ThreadNote>
        ) : (
          <ThreadMessage key={entry.id} from={entry.from} time={entry.time}>
            <ThreadText text={entry.text} />
            {entry.sources && entry.sources.length > 0 && (
              <Sources sources={entry.sources} />
            )}
          </ThreadMessage>
        )
      )}
    </ChannelMock>
  )
}

function Sources({ sources }: { sources: readonly ThreadSource[] }) {
  const t = useTranslations("Screens.I1")
  return (
    <div className="grid gap-1.5">
      <span className="text-caption text-muted-foreground">{t("sources")}</span>
      <ItemGroup>
        {sources.map((source) => (
          <Item
            key={source.n}
            size="xs"
            variant="outline"
            render={<a href="#" />}
          >
            <ItemMedia>
              <Icon name="file-text" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>
                {source.n}. {source.title}
              </ItemTitle>
              <ItemDescription>{source.where}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </div>
  )
}
