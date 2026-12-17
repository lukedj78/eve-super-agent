"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@eve-super-agent/ui/components/input-group"
import { Message, MessageContent } from "@eve-super-agent/ui/components/message"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Trace,
  TraceIcon,
  TraceLine,
  TraceTitle,
  type TraceStatus,
} from "@eve-super-agent/ui/components/trace"
import { Typeset } from "@eve-super-agent/ui/components/typography"

// The conversation column the chat components of area B are drawn in (DESIGN.md, «Barra superiore e testata di
// pagina», Chat): no page head, the conversation and the composer in one column of 768px at most, centred in the
// panel. The newest message sits at the bottom, over the composer, and the column scrolls up from there, as the chat
// does. Shared by the views of components/screens/chat; it draws what B2 draws with the same primitives, so a
// component board sits in the conversation it will appear in.

/** The panel: messages that scroll from the bottom, then the composer (or what takes its place) under them. */
export function ConversationColumn({
  children,
  composer,
  busy,
}: {
  children: ReactNode
  composer?: ReactNode
  /** The column is loading: `aria-busy` for whoever reads it. */
  busy?: boolean
}) {
  return (
    <div className="flex h-full min-h-0 flex-col" aria-busy={busy || undefined}>
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-6 pb-4 md:px-6">
          {children}
        </div>
      </div>
      {composer && (
        <div className="mx-auto w-full max-w-3xl flex-none px-4 pb-4 md:px-6 md:pb-6">
          {composer}
        </div>
      )}
    </div>
  )
}

/** What the person wrote, at the end of the line. */
export function UserMessage({
  text,
  children,
}: {
  text: string
  children?: ReactNode
}) {
  return (
    <Message align="end">
      <MessageContent>
        {children}
        <Bubble align="end" variant="muted">
          <BubbleContent>{text}</BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  )
}

/** Eve's reply: flowing text, then whatever the turn drew (a trace, a card). */
export function AssistantMessage({
  text,
  before,
  children,
}: {
  text?: readonly string[]
  /** Drawn above the text: the steps that led to it. */
  before?: ReactNode
  children?: ReactNode
}) {
  return (
    <Message>
      <MessageContent>
        {before}
        {text && text.length > 0 && (
          <Typeset preset="chat">
            {text.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </Typeset>
        )}
        {children}
      </MessageContent>
    </Message>
  )
}

/** One step line of a trace with its status icon: done, running or failed. */
export function StepLine({
  status,
  children,
}: {
  status?: TraceStatus
  children: ReactNode
}) {
  return (
    <TraceLine status={status}>
      <TraceIcon>
        <Icon
          name={
            status === "running"
              ? "loader-circle"
              : status === "error"
                ? "circle-alert"
                : "circle-check"
          }
        />
      </TraceIcon>
      <TraceTitle>{children}</TraceTitle>
    </TraceLine>
  )
}

/** The turn is still working: one running line, as the chat shows before the first words. */
export function Working({ label }: { label: ReactNode }) {
  return (
    <Message>
      <MessageContent>
        <Trace>
          <StepLine status="running">{label}</StepLine>
        </Trace>
      </MessageContent>
    </Message>
  )
}

/**
 * The composer's shape (B1, B2): the message field, Attach on the left, Send on the right. Send is the view's one
 * yellow action only when nothing else asks for one: while a turn runs (an approval, a question waits) it is Stop,
 * and a disabled field gets an outline Send, since a pale yellow reads as broken (DESIGN.md, «Pagine di accesso»).
 */
export function ComposerShape({
  value,
  placeholder,
  busy,
  disabled,
  readOnly,
  tools,
  action,
}: {
  value?: string
  placeholder?: string
  busy?: boolean
  disabled?: boolean
  /** Nothing can be written here (a shared copy): no Attach, the view's own action in Send's place. */
  readOnly?: boolean
  /** Controls after Attach: the connections menu (B10). */
  tools?: ReactNode
  /** Takes Send's place: a button of the view's own (B14). */
  action?: ReactNode
}) {
  const t = useTranslations("Screens.chatParts")
  return (
    <InputGroup>
      <InputGroupTextarea
        aria-label={t("message")}
        placeholder={placeholder ?? t("placeholder")}
        rows={2}
        defaultValue={value}
        disabled={disabled}
        readOnly={readOnly}
      />
      <InputGroupAddon align="block-end">
        {!readOnly && (
          <InputGroupButton
            size="icon-sm"
            variant="outline"
            aria-label={t("attach")}
            disabled={disabled}
          >
            <Icon name="plus" />
          </InputGroupButton>
        )}
        {tools}
        {action ? (
          <div className="ms-auto">{action}</div>
        ) : busy ? (
          <InputGroupButton
            size="icon-sm"
            variant="outline"
            aria-label={t("stop")}
            className="ms-auto"
          >
            <Icon name="square" />
          </InputGroupButton>
        ) : (
          <InputGroupButton
            size="icon-sm"
            variant={disabled ? "outline" : "default"}
            aria-label={t("send")}
            className="ms-auto"
            disabled={disabled || !value}
          >
            <Icon name="arrow-up" />
          </InputGroupButton>
        )}
      </InputGroupAddon>
    </InputGroup>
  )
}

/** The conversation while it loads: two exchanges of bubbles in their places, the composer's frame under them. */
export function ConversationSkeleton({ children }: { children?: ReactNode }) {
  return (
    <ConversationColumn
      busy
      composer={<Skeleton shape="field" className="h-24 w-full" />}
    >
      <Skeleton shape="bubble-end" className="h-10 w-2/5 self-end" />
      <div className="grid gap-2">
        <Skeleton shape="line" className="h-3.5 w-11/12" />
        <Skeleton shape="line" className="h-3.5 w-4/5" />
        <Skeleton shape="line" className="h-3.5 w-3/5" />
      </div>
      <Skeleton shape="bubble-end" className="h-10 w-1/2 self-end" />
      {children ?? (
        <div className="grid gap-2">
          <Skeleton shape="line" className="h-3.5 w-full" />
          <Skeleton shape="line" className="h-3.5 w-2/3" />
        </div>
      )}
    </ConversationColumn>
  )
}
