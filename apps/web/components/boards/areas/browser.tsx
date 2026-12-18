"use client"

import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Message, MessageContent } from "@eve-super-agent/ui/components/message"
import {
  Trace,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"
import {
  BrowserSessionSkeleton,
  BrowserSessionView,
} from "@/components/screens/browser/d1-browser-session"
import {
  HandoffSkeleton,
  HandoffView,
} from "@/components/screens/browser/d2-handoff"
import { InteractionPromptView } from "@/components/screens/browser/d3-interaction-prompt"

import {
  BROWSER_SESSION,
  DESKTOP_SESSION,
  HANDOFF,
  LOAD_ERROR,
  NEW_SESSION,
  PROMPT_OPTIONS,
  PROMPT_TEXT,
} from "../fixtures/browser"
import type { BoardArea } from "../registry"

const noop = () => {}

export const BROWSER: BoardArea = {
  key: "browser",
  label: "D · Browser agent",
  entries: [
    {
      id: "D1",
      panel: true,
      title: "Chat with browser capture panel",
      area: "browser",
      route: "/browser/[id]",
      nav: "browser",
      crumbs: ["Browser", "Order 4471 on the Brightwater portal"],
      states: [
        "ready",
        "loading",
        "empty",
        "error",
        "extra-floating",
        "extra-past-screenshot",
        "extra-desktop",
      ],
      render: (state) => {
        if (state === "loading") return <BrowserSessionSkeleton />
        const handlers = {
          onSend: noop,
          onStop: noop,
          onTakeOver: noop,
          onSelectShot: noop,
          onBackToLive: noop,
          onLayoutChange: noop,
          onDeviceChange: noop,
          onRetry: noop,
        }
        switch (state) {
          case "empty":
            return <BrowserSessionView session={NEW_SESSION} {...handlers} />
          case "error":
            return (
              <BrowserSessionView
                session={BROWSER_SESSION}
                error={LOAD_ERROR}
                {...handlers}
              />
            )
          case "extra-floating":
            return (
              <BrowserSessionView
                session={BROWSER_SESSION}
                layout="floating"
                {...handlers}
              />
            )
          case "extra-past-screenshot":
            return (
              <BrowserSessionView
                session={BROWSER_SESSION}
                viewing="s3"
                {...handlers}
              />
            )
          case "extra-desktop":
            return (
              <BrowserSessionView session={DESKTOP_SESSION} {...handlers} />
            )
          default:
            return (
              <BrowserSessionView session={BROWSER_SESSION} {...handlers} />
            )
        }
      },
    },
    {
      id: "D2",
      title: "Human handoff and live view",
      area: "browser",
      route: "/handoff/[token]",
      nav: "browser",
      crumbs: ["Browser", "Take over"],
      states: [
        "ready",
        "loading",
        "error",
        "extra-in-control",
        "extra-handed-back",
        "extra-expired",
      ],
      render: (state) =>
        state === "loading" ? (
          <HandoffSkeleton />
        ) : (
          <HandoffView
            handoff={HANDOFF}
            stage={
              state === "extra-in-control"
                ? "in-control"
                : state === "extra-handed-back"
                  ? "handed-back"
                  : "waiting"
            }
            expired={state === "extra-expired"}
            error={state === "error" ? LOAD_ERROR : undefined}
            onTakeOver={noop}
            onHandBack={noop}
            onCancel={noop}
            onOpenChat={noop}
            onRetry={noop}
          />
        ),
    },
    {
      id: "D3",
      panel: true,
      title: "Interaction prompt",
      area: "browser",
      route: "component",
      nav: "browser",
      crumbs: ["Browser", "Order 4471 on the Brightwater portal"],
      states: ["ready", "extra-free-text", "extra-answered"],
      render: (state) => (
        <InChat>
          {state === "extra-free-text" ? (
            <InteractionPromptView
              prompt={PROMPT_TEXT}
              onAnswer={noop}
              onSkip={noop}
            />
          ) : (
            <InteractionPromptView
              prompt={PROMPT_OPTIONS}
              answer={state === "extra-answered" ? "Express" : undefined}
              onAnswer={noop}
              onSkip={noop}
            />
          )}
        </InChat>
      ),
    },
  ],
}

/** A chat component drawn where it appears: a conversation column with the turn that led to it. */
function InChat({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:px-6">
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent>
              The second box of order 4471 arrived damaged. Ask Brightwater for
              a replacement.
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <Trace>
            <TraceLine>
              <TraceIcon>
                <Icon name="circle-check" />
              </TraceIcon>
              <TraceTitle>
                Open the order on portal.brightwater.example · done
              </TraceTitle>
            </TraceLine>
            <TraceLine>
              <TraceIcon>
                <Icon name="circle-check" />
              </TraceIcon>
              <TraceTitle>Start a replacement request · done</TraceTitle>
            </TraceLine>
          </Trace>
          {children}
        </MessageContent>
      </Message>
    </div>
  )
}
