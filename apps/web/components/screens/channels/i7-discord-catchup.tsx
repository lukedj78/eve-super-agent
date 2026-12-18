"use client"

import { useTranslations } from "next-intl"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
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

// I7 · Discord catch-up thread (channel: discord). Asked to catch someone up, Eve reads the channel's recent messages
// and posts the few things that happened, each with how much talk it drew; a follow-up question gets an answer that
// cites the message it came from, and small talk gets no reply. Follows T5 (reads recent messages, catch-up skill,
// can stay silent). Ours: the catch-up names its window and its count, and the answer cites who said it and when.

export type CatchUpTopic = { title: string; activity: string }

export type DiscordCatchUp = {
  eve: Speaker
  ask: { from: Speaker; time: string; text: string }
  catchUp: {
    time: string
    hours: number
    messages: number
    topics: readonly CatchUpTopic[]
  }
  question: { from: Speaker; time: string; text: string }
  answer: { time: string; text: CitedText; source: string }
  chatter: { from: Speaker; time: string; text: string }
}

export function DiscordCatchUpView({
  place,
  thread,
}: {
  place: string
  thread: DiscordCatchUp
}) {
  const t = useTranslations("Screens.I7")
  const { ask, catchUp, question, answer, chatter } = thread
  return (
    <ChannelMock icon="users" channel={t("channel")} place={place}>
      <ThreadMessage from={ask.from} time={ask.time}>
        <ThreadText text={ask.text} />
      </ThreadMessage>
      <ThreadMessage from={thread.eve} time={catchUp.time}>
        <ThreadText
          text={t("intro", {
            hours: catchUp.hours,
            messages: catchUp.messages,
          })}
        />
        <ItemGroup>
          {catchUp.topics.map((topic) => (
            <Item key={topic.title} size="xs" variant="outline">
              <ItemContent>
                <ItemTitle>{topic.title}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <span className="text-caption text-muted-foreground">
                  {topic.activity}
                </span>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
        <span className="text-caption text-muted-foreground">{t("digIn")}</span>
      </ThreadMessage>
      <ThreadMessage from={question.from} time={question.time}>
        <ThreadText text={question.text} />
      </ThreadMessage>
      <ThreadMessage from={thread.eve} time={answer.time}>
        <ThreadText text={answer.text} />
        <span className="text-caption text-muted-foreground">
          {t("source", { source: answer.source })}
        </span>
      </ThreadMessage>
      <ThreadMessage from={chatter.from} time={chatter.time}>
        <ThreadText text={chatter.text} />
      </ThreadMessage>
      <ThreadNote icon="eye">{t("quiet")}</ThreadNote>
    </ChannelMock>
  )
}
