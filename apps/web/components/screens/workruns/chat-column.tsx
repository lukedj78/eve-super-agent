"use client"

import type { ReactNode } from "react"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Message, MessageContent } from "@eve-super-agent/ui/components/message"
import {
  Trace,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
  type TraceStatus,
} from "@eve-super-agent/ui/components/trace"
import { Typeset } from "@eve-super-agent/ui/components/typography"

// The conversation a chat component of area E (E7, E9, E11) is drawn in: the 768px column of the chat (DESIGN.md,
// «Chat»), the person's message as a muted bubble at the end, Eve's reply as plain text at the start with the steps it
// took as a Trace. Shared by the views of this area only; the chat's own screens (B1, B2) draw the composer.

/** The conversation column, centred in the panel. */
export function ChatColumn({
  busy,
  children,
}: {
  busy?: boolean
  children: ReactNode
}) {
  return (
    <div
      aria-busy={busy || undefined}
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-6 pb-10 md:px-6"
    >
      {children}
    </div>
  )
}

/** What the person wrote. */
export function PersonMessage({ children }: { children: ReactNode }) {
  return (
    <Message align="end">
      <MessageContent>
        <Bubble align="end" variant="muted">
          <BubbleContent>{children}</BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  )
}

/** Eve's reply: its steps, its words, then whatever it brings (a card, a chart). */
export function EveMessage({
  steps,
  text,
  children,
}: {
  steps?: readonly ChatStep[]
  text?: ReactNode
  children?: ReactNode
}) {
  return (
    <Message align="start">
      <MessageContent>
        {steps && steps.length > 0 && <ChatSteps steps={steps} />}
        {text && (
          <Typeset preset="chat">
            <p>{text}</p>
          </Typeset>
        )}
        {children}
      </MessageContent>
    </Message>
  )
}

export type ChatStep = {
  title: string
  detail?: string
  status?: TraceStatus | "done"
}

const stepIcon: Record<NonNullable<ChatStep["status"]>, IconName> = {
  done: "circle-check",
  running: "loader-circle",
  error: "circle-alert",
  pending: "circle-dashed",
}

/** The tools Eve called, one line each. */
export function ChatSteps({ steps }: { steps: readonly ChatStep[] }) {
  return (
    <Trace>
      {steps.map((step) => {
        const status = step.status ?? "done"
        return (
          <TraceLine
            key={step.title}
            status={status === "done" ? undefined : status}
          >
            <TraceIcon>
              <Icon name={stepIcon[status]} />
            </TraceIcon>
            <TraceTitle>{step.title}</TraceTitle>
            {step.detail && <TraceDescription>{step.detail}</TraceDescription>}
          </TraceLine>
        )
      })}
    </Trace>
  )
}
