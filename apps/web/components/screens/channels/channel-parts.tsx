"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { ItemMedia } from "@eve-super-agent/ui/components/item"
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@eve-super-agent/ui/components/marker"
import {
  Message,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@eve-super-agent/ui/components/message"
import { Separator } from "@eve-super-agent/ui/components/separator"

// The parts every board of area I shares (channel surfaces: what Eve posts in other products). Each board draws the
// channel as a message mock in our own design language, never in the other product's look: a neutral page, a card
// whose head names the channel in words beside a generic icon, and a thread of Message and Bubble primitives. A part
// that is only area I's lives here rather than in components/screens/parts.tsx.

/** Who wrote a message: Eve, a person, or the business Eve speaks for in a customer's channel. */
export type Speaker = {
  name: string
  initials?: string
  kind?: "eve" | "person" | "business"
}

/** A line of text with numbered citations in it: strings are text, numbers point at a source. */
export type CitedText = readonly (string | number)[]

/** The neutral page and the card of the channel: its icon, its name in words and the place (a channel, a thread). */
export function ChannelMock({
  icon,
  channel,
  place,
  action,
  narrow,
  children,
}: {
  icon: IconName
  channel: ReactNode
  place: ReactNode
  action?: ReactNode
  /** A phone's thread (text messages): a narrower card. */
  narrow?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex min-h-svh items-start justify-center px-4 py-6 md:items-center md:px-10 md:py-10">
      <Card
        size="sm"
        className={narrow ? "w-full max-w-md" : "w-full max-w-3xl"}
      >
        <CardHeader>
          <div className="flex min-w-0 items-center gap-3">
            <ItemMedia variant="icon">
              <Icon name={icon} />
            </ItemMedia>
            <div className="grid min-w-0 gap-0.5">
              <CardTitle render={<h1 />}>{channel}</CardTitle>
              <CardDescription>{place}</CardDescription>
            </div>
          </div>
          {action && <CardAction>{action}</CardAction>}
        </CardHeader>
        <Separator />
        <div className="grid gap-5">{children}</div>
      </Card>
    </div>
  )
}

/** The mark beside a message: Eve's on the ink, a person's initials in a disc, a business's in a square. */
export function SpeakerAvatar({ speaker }: { speaker: Speaker }) {
  if (speaker.kind === "eve")
    return (
      <Avatar
        shape="square"
        tone="tint"
        className="self-start"
        aria-hidden="true"
      >
        <AvatarFallback>
          <Icon name="sparkles" />
        </AvatarFallback>
      </Avatar>
    )
  return (
    <Avatar
      shape={speaker.kind === "business" ? "square" : "circle"}
      className="self-start"
      aria-hidden="true"
    >
      <AvatarFallback>
        {speaker.initials ?? initialsOf(speaker.name)}
      </AvatarFallback>
    </Avatar>
  )
}

function initialsOf(name: string) {
  return name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase())
    .join("")
    .slice(0, 2)
}

/** One message of a channel thread: the mark, the name (Eve's with its Agent label) and the time, then the content. */
export function ThreadMessage({
  from,
  time,
  footer,
  children,
}: {
  from: Speaker
  time: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  const t = useTranslations("Screens.I")
  return (
    <Message>
      <SpeakerAvatar speaker={from} />
      <MessageContent>
        <MessageHeader>
          <span className="truncate text-foreground">{from.name}</span>
          {from.kind === "eve" && (
            <Badge size="sm" variant="secondary">
              {t("agent")}
            </Badge>
          )}
          <span className="flex-none">{time}</span>
        </MessageHeader>
        {children}
        {footer && <MessageFooter>{footer}</MessageFooter>}
      </MessageContent>
    </Message>
  )
}

/** The words of a thread message, as plain flowing text, with its citations as small numbered labels. */
export function ThreadText({ text }: { text: string | CitedText }) {
  const parts = typeof text === "string" ? [text] : text
  return (
    <Bubble variant="ghost">
      <BubbleContent>
        {parts.map((part, i) =>
          typeof part === "number" ? (
            <Badge
              key={i}
              size="sm"
              variant="secondary"
              shape="square"
              className="mx-0.5 align-text-top"
            >
              {part}
            </Badge>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </BubbleContent>
    </Bubble>
  )
}

/** A note in the thread that is not a message: Eve stayed quiet, a specialist joined, an approval happened elsewhere. */
export function ThreadNote({
  icon,
  indent = true,
  children,
}: {
  icon: IconName
  /** In line with the messages' text (past the mark), or across the whole thread. */
  indent?: boolean
  children: ReactNode
}) {
  return (
    <div className={indent ? "ps-10" : undefined}>
      <Marker>
        <MarkerIcon>
          <Icon name={icon} />
        </MarkerIcon>
        <MarkerContent>{children}</MarkerContent>
      </Marker>
    </div>
  )
}

/** A row of the buttons Eve posts under a message (approve, open, show more). */
export function ThreadActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>
}
