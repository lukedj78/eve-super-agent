"use client"

import { useFormatter, useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"

import { Link } from "@/i18n/navigation"
import type { BrowserCard as BrowserCardData } from "@/lib/chat/answer-parts"

// Eve's browser in the chat, under the step that started it: the task it works on, with Watch to follow it on D1,
// the step it hands to the person, with Take over (the D2 link, the turn's main action), or a sign-in waiting for the
// person's approval (G7), with Review; the links say until when they work.

export function BrowserCard({
  card,
  latest,
}: {
  card: BrowserCardData
  /** Under the conversation's last reply: its link is the turn's main action (yellow); an older one is outline. */
  latest: boolean
}) {
  const t = useTranslations("Chat.browser")
  const format = useFormatter()
  if (card.kind === "task")
    return (
      <Item variant="outline" size="sm">
        <ItemMedia variant="icon">
          <Icon name="globe" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{t("taskTitle")}</ItemTitle>
          <ItemDescription>
            {t("taskDescription", { title: card.title })}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/browser/${card.id}`} />}
          >
            <Icon name="monitor" />
            {t("watch")}
          </Button>
        </ItemActions>
      </Item>
    )
  const until = t("expires", {
    time: format.dateTime(card.expiresAt, {
      hour: "2-digit",
      minute: "2-digit",
    }),
  })
  if (card.kind === "sign-in")
    return (
      <Item variant="outline" size="sm" tone="warning">
        <ItemMedia variant="icon">
          <Icon name="key" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{t("signInTitle", { site: card.site })}</ItemTitle>
          <ItemDescription>
            {t("signInDescription", { account: card.account })}
          </ItemDescription>
          <ItemDescription>{until}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button
            size="sm"
            variant={latest ? "default" : "outline"}
            render={<Link href={card.path} />}
          >
            <Icon name="key" />
            {t("review")}
          </Button>
        </ItemActions>
      </Item>
    )
  return (
    <Item variant="outline" size="sm" tone="warning">
      <ItemMedia variant="icon">
        <Icon name="hand" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{t("handoffTitle")}</ItemTitle>
        <ItemDescription>{card.need}</ItemDescription>
        <ItemDescription>{until}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          size="sm"
          variant={latest ? "default" : "outline"}
          render={<Link href={card.path} />}
        >
          <Icon name="hand" />
          {t("takeOver")}
        </Button>
      </ItemActions>
    </Item>
  )
}
