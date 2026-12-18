"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import {
  Message,
  MessageContent,
  MessageFooter,
} from "@eve-super-agent/ui/components/message"

import {
  ChannelMock,
  ThreadMessage,
  ThreadNote,
  ThreadText,
  type Speaker,
} from "./channel-parts"

// I9 · Customer channel: order update and specialist reply (channel: the customer's own chat). What the customer of a
// business sees: Eve, speaking for the business and saying it is an assistant, sends an order update unasked; when
// the customer asks for something the policy does not allow, Eve says why and hands the case to a specialist, who
// joins the same conversation. Follows T27 (proactive order updates, policy instead of approval, human takeover).
// Ours: the assistant carries the Agent label on every message, and the handoff is a note in the thread with the
// specialist's name.

export type CustomerChannel = {
  business: string
  assistant: Speaker
  specialist: Speaker
  update: {
    time: string
    text: string
    title: string
    details: readonly { label: string; value: string }[]
  }
  question: { time: string; text: string }
  handoff: { time: string; text: string }
  joinedAt: string
  reply: { time: string; text: string }
}

export function CustomerChannelView({
  place,
  channel,
}: {
  place: string
  channel: CustomerChannel
}) {
  const t = useTranslations("Screens.I9")
  const { update, question, handoff, reply } = channel
  return (
    <ChannelMock
      icon="shopping-bag"
      channel={t("channel")}
      place={place}
      narrow
    >
      <ThreadMessage from={channel.assistant} time={update.time}>
        <ThreadText text={update.text} />
        <Bubble variant="outline" className="max-md:max-w-full">
          <BubbleContent>
            <div className="grid gap-2 py-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label">{update.title}</span>
                <Badge variant="info">{t("shipped")}</Badge>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 md:gap-x-6">
                {update.details.map((detail) => (
                  <div key={detail.label} className="contents">
                    <dt className="text-muted-foreground">{detail.label}</dt>
                    <dd>{detail.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </BubbleContent>
        </Bubble>
      </ThreadMessage>
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent>{question.text}</BubbleContent>
          </Bubble>
          <MessageFooter>{question.time}</MessageFooter>
        </MessageContent>
      </Message>
      <ThreadMessage from={channel.assistant} time={handoff.time}>
        <ThreadText text={handoff.text} />
      </ThreadMessage>
      <ThreadNote icon="user-check" indent={false}>
        {t("joined", {
          name: channel.specialist.name,
          business: channel.business,
          time: channel.joinedAt,
        })}
      </ThreadNote>
      <ThreadMessage from={channel.specialist} time={reply.time}>
        <ThreadText text={reply.text} />
      </ThreadMessage>
    </ChannelMock>
  )
}
