"use client"

import { useTranslations } from "next-intl"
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
import { EmailCheckCard } from "./email-check"
import { OrderCard } from "./order-card"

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
        <OrderCard
          title={update.title}
          status={t("shipped")}
          details={update.details}
        />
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

/** T27 on the board: the customer asks about an order, Eve needs the email proved, and the code is on its way. */
export type CustomerEmailCheck = {
  business: string
  assistant: Speaker
  email: string
  question: { time: string; text: string }
  answer: { time: string; text: string }
  code: string
  resendIn: number
}

export function CustomerEmailCheckView({
  place,
  check,
}: {
  place: string
  check: CustomerEmailCheck
}) {
  const t = useTranslations("Screens.I9")
  return (
    <ChannelMock
      icon="shopping-bag"
      channel={t("channel")}
      place={place}
      narrow
    >
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent>{check.question.text}</BubbleContent>
          </Bubble>
          <MessageFooter>{check.question.time}</MessageFooter>
        </MessageContent>
      </Message>
      <ThreadMessage from={check.assistant} time={check.answer.time}>
        <ThreadText text={check.answer.text} />
      </ThreadMessage>
      <EmailCheckCard
        business={check.business}
        email={check.email}
        sent
        code={check.code}
        problem={null}
        busy={null}
        resendIn={check.resendIn}
        onCodeChange={() => {}}
        onSend={() => {}}
        onConfirm={() => {}}
      />
    </ChannelMock>
  )
}
