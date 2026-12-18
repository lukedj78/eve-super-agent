"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Separator } from "@eve-super-agent/ui/components/separator"
import { Typeset } from "@eve-super-agent/ui/components/typography"
import {
  Stat,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"

import {
  ChannelMock,
  ThreadMessage,
  ThreadText,
  type Speaker,
} from "./channel-parts"

// I3 · Email weekly digest and reply-to-act thread (channel: email). On Monday morning Eve mails the week: what got
// done, what is waiting on the person, each waiting item numbered so a short reply acts on it. The person replies
// "approve 1", Eve checks the sender and answers in the same thread. Follows T13 (the Monday digest and the email
// thread) and T18 (a send-readiness check). Ours: every reply is matched to an allowed sender before anything runs,
// and the digest says so under the list.

export type DigestItem = { title: string; detail: string }

export type EmailDigest = {
  workspace: string
  eve: Speaker
  person: Speaker
  /** "Mon 08:00 · to Maya Rossi". */
  sentLine: string
  figures: { done: number; answered: number; waiting: number }
  waiting: readonly DigestItem[]
  reply: { sentLine: string; text: string; quote: string }
  answer: { sentLine: string; text: string }
}

export function EmailDigestView({ digest }: { digest: EmailDigest }) {
  const t = useTranslations("Screens.I3")
  return (
    <ChannelMock
      icon="mail"
      channel={t("channel")}
      place={t("subject", { workspace: digest.workspace })}
    >
      <ThreadMessage from={digest.eve} time={digest.sentLine}>
        <ThreadText
          text={t("greeting", { name: digest.person.name.split(" ")[0] ?? "" })}
        />
        <StatGroup aria-label={t("figures")}>
          <Stat size="compact" appearance="tile">
            <StatLabel>{t("done")}</StatLabel>
            <StatValue>{digest.figures.done}</StatValue>
          </Stat>
          <Stat size="compact" appearance="tile">
            <StatLabel>{t("answered")}</StatLabel>
            <StatValue>{digest.figures.answered}</StatValue>
          </Stat>
          <Stat size="compact" appearance="tile">
            <StatLabel>{t("waiting")}</StatLabel>
            <StatValue>{digest.figures.waiting}</StatValue>
          </Stat>
        </StatGroup>
        <div className="grid gap-1.5">
          <span className="text-caption text-muted-foreground">
            {t("waitingList")}
          </span>
          <ItemGroup>
            {digest.waiting.map((item, i) => (
              <Item key={item.title} size="xs" variant="outline">
                <ItemMedia>
                  <Badge size="sm" variant="secondary" shape="square">
                    {i + 1}
                  </Badge>
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{item.title}</ItemTitle>
                  <ItemDescription>{item.detail}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        </div>
        <span className="text-caption text-muted-foreground">
          {t("replyHint")}
        </span>
      </ThreadMessage>
      <Separator />
      <ThreadMessage from={digest.person} time={digest.reply.sentLine}>
        <ThreadText text={digest.reply.text} />
        <Typeset preset="chat">
          <blockquote>{digest.reply.quote}</blockquote>
        </Typeset>
      </ThreadMessage>
      <Separator />
      <ThreadMessage from={digest.eve} time={digest.answer.sentLine}>
        <ThreadText text={digest.answer.text} />
      </ThreadMessage>
    </ChannelMock>
  )
}
