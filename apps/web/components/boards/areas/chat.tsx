"use client"

import {
  SharedSessionSkeleton,
  SharedSessionView,
} from "@/components/screens/chat/b4-shared-session"
import { UsageLimitView } from "@/components/screens/chat/b2-usage-limit"
import { ActivitySheet } from "@/components/screens/chat/b2-activity"
import { MessagePartsView } from "@/components/screens/chat/b5-message-parts"
import { ApprovalCardView } from "@/components/screens/chat/b6-approval-card"
import { ConnectPromptView } from "@/components/screens/chat/b7-connect-prompt"
import { AskQuestionView } from "@/components/screens/chat/b8-ask-question"
import { GenerativeCardView } from "@/components/screens/chat/b9-generative-card"
import { ConnectionsMenuView } from "@/components/screens/chat/b10-connections-menu"
import { SetupBlockerView } from "@/components/screens/chat/b11-setup-blocker"
import { SaveMemoryView } from "@/components/screens/chat/b12-save-memory"
import { ErrorToastView } from "@/components/screens/chat/b13-error-toast"
import {
  SharedCopySkeleton,
  SharedCopyView,
} from "@/components/screens/chat/b14-shared-copy"
import { ResultCardsView } from "@/components/screens/chat/b15-result-cards"
import { StreamInspectorView } from "@/components/screens/chat/b16-stream-inspector"
import {
  AllConversationsSkeleton,
  AllConversationsView,
} from "@/components/screens/chat/b17-all-conversations"

import {
  ACTIVITY,
  APPROVAL,
  BLOCKER,
  CONNECT,
  CONNECTIONS,
  CONNECTIONS_EXCHANGE,
  CONVERSATION_TOTALS,
  CONVERSATIONS,
  FAILED_TURN,
  GENERATED,
  INSPECTION,
  INSPECTION_FAILED,
  LOAD_ERROR,
  MEMORY,
  MESSAGE_PARTS,
  QUESTIONS,
  REJECT_REASON,
  RESULTS,
  SHARED_COPY,
  SHARED_SESSION,
  USAGE_LIMIT,
} from "../fixtures/chat"
import type { BoardArea } from "../registry"

// The boards of area B drawn by the app. B1, B2 and B3 (new chat, conversation, history) are rebuilt with the chat
// itself (components/chat) and are not drawn here, except B2's usage limit, a card in the conversation, and its activity panel. Every component is drawn in the conversation it appears in.

const noop = () => {}

export const CHAT: BoardArea = {
  key: "chat",
  label: "B · Chat components",
  entries: [
    {
      id: "B2",
      panel: true,
      title: "Conversation: usage limit reached",
      area: "chat",
      route: "/chat/[id]",
      nav: "chat",
      crumbs: ["Chat", "Support tickets by topic"],
      states: ["ready", "extra-continued", "extra-stopped", "extra-activity"],
      render: (state) => (
        <>
          <UsageLimitView
            ask={USAGE_LIMIT}
            stage={
              state === "extra-continued" || state === "extra-activity"
                ? "continued"
                : state === "extra-stopped"
                  ? "stopped"
                  : "waiting"
            }
          />
          {state === "extra-activity" && (
            <ActivitySheet activity={ACTIVITY} open trigger={false} />
          )}
        </>
      ),
    },
    {
      id: "B4",
      panel: true,
      title: "Shared link that resumes the session",
      area: "chat",
      route: "/s/[id]",
      nav: "chat",
      crumbs: ["Chat", SHARED_SESSION.title],
      states: [
        "ready",
        "loading",
        "error",
        "extra-catching-up",
        "extra-expired",
        "extra-private",
      ],
      render: (state) =>
        state === "loading" ? (
          <SharedSessionSkeleton />
        ) : (
          <SharedSessionView
            session={SHARED_SESSION}
            catchingUp={state === "extra-catching-up"}
            expired={state === "extra-expired"}
            privateOf={
              state === "extra-private" ? SHARED_SESSION.owner : undefined
            }
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "B14",
      title: "Read-only shared copy of a conversation",
      area: "chat",
      route: "/share/[id]",
      nav: "none",
      crumbs: [],
      frame: "bare",
      states: ["ready", "loading", "error", "extra-removed"],
      render: (state) =>
        state === "loading" ? (
          <SharedCopySkeleton />
        ) : (
          <SharedCopyView
            copy={SHARED_COPY}
            removed={state === "extra-removed"}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "B5",
      panel: true,
      title: "Message parts: reasoning, tool rows, evidence",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Refund for order 4471"],
      states: ["ready", "loading"],
      render: (state) => (
        <MessagePartsView
          parts={MESSAGE_PARTS}
          streaming={state === "loading"}
        />
      ),
    },
    {
      id: "B6",
      panel: true,
      title: "Approval card",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Customer email draft"],
      states: [
        "ready",
        "extra-reject",
        "extra-approved",
        "extra-rejected",
        "error",
      ],
      render: (state) => (
        <ApprovalCardView
          approval={APPROVAL}
          stage={
            state === "extra-reject"
              ? "rejecting"
              : state === "extra-approved"
                ? "approved"
                : state === "extra-rejected"
                  ? "rejected"
                  : "waiting"
          }
          reason={
            state === "extra-reject" || state === "extra-rejected"
              ? REJECT_REASON
              : undefined
          }
          error={state === "error" ? {} : undefined}
          onRetry={noop}
        />
      ),
    },
    {
      id: "B7",
      panel: true,
      title: "Connection authorization prompt",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Product shoot with Lumen Studio"],
      states: ["ready", "extra-connecting", "extra-connected", "error"],
      render: (state) => (
        <ConnectPromptView
          prompt={CONNECT}
          stage={
            state === "extra-connecting"
              ? "connecting"
              : state === "extra-connected"
                ? "connected"
                : "waiting"
          }
          error={state === "error" ? {} : undefined}
        />
      ),
    },
    {
      id: "B8",
      panel: true,
      title: "Ask-question form",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Studio lights order"],
      states: ["ready", "extra-typed", "extra-answered"],
      render: (state) => (
        <AskQuestionView
          set={QUESTIONS}
          active={state === "extra-typed" ? "note" : undefined}
          answered={state === "extra-answered"}
        />
      ),
    },
    {
      id: "B9",
      panel: true,
      title: "Generative UI card",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Orders this week"],
      states: ["ready", "loading", "error"],
      render: (state) => (
        <GenerativeCardView
          card={GENERATED}
          building={state === "loading"}
          error={state === "error" ? {} : undefined}
        />
      ),
    },
    {
      id: "B10",
      panel: true,
      title: "Composer connections menu",
      area: "chat",
      route: "popover",
      nav: "chat",
      crumbs: ["Chat", "Brand guide"],
      states: ["ready", "empty"],
      render: (state) => (
        <ConnectionsMenuView
          exchange={CONNECTIONS_EXCHANGE}
          connections={state === "empty" ? [] : CONNECTIONS}
        />
      ),
    },
    {
      id: "B11",
      panel: true,
      title: "Setup-blocker state",
      area: "chat",
      route: "state",
      nav: "chat",
      crumbs: ["Chat", "New chat"],
      states: ["ready", "extra-member"],
      render: (state) => (
        <SetupBlockerView
          blocker={BLOCKER}
          role={state === "extra-member" ? "member" : "admin"}
        />
      ),
    },
    {
      id: "B12",
      panel: true,
      title: "Save-memory approve or skip card",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Weekly update"],
      states: ["ready", "extra-saved", "extra-skipped", "error"],
      render: (state) => (
        <SaveMemoryView
          ask={MEMORY}
          stage={
            state === "extra-saved"
              ? "saved"
              : state === "extra-skipped"
                ? "skipped"
                : "waiting"
          }
          error={state === "error" ? {} : undefined}
        />
      ),
    },
    {
      id: "B13",
      panel: true,
      title: "Error toast",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Customer email draft"],
      states: ["error", "extra-offline"],
      render: (state) => (
        <ErrorToastView
          turn={FAILED_TURN}
          kind={state === "extra-offline" ? "offline" : "failed"}
        />
      ),
    },
    {
      id: "B15",
      panel: true,
      title: "Result cards: task list, task, statistics, text analysis",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Autumn launch"],
      states: [
        "ready",
        "loading",
        "extra-task",
        "extra-statistics",
        "extra-text-analysis",
      ],
      render: (state) => (
        <ResultCardsView
          results={RESULTS}
          loading={state === "loading"}
          kind={
            state === "extra-task"
              ? "task"
              : state === "extra-statistics"
                ? "statistics"
                : state === "extra-text-analysis"
                  ? "text-analysis"
                  : "task-list"
          }
        />
      ),
    },
    {
      id: "B16",
      panel: true,
      title: "Stream inspector (developer view)",
      area: "chat",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Order 4471"],
      states: ["ready", "extra-streaming", "error"],
      render: (state) => (
        <StreamInspectorView
          inspection={state === "error" ? INSPECTION_FAILED : INSPECTION}
          state={
            state === "extra-streaming"
              ? "streaming"
              : state === "error"
                ? "failed"
                : "finished"
          }
        />
      ),
    },
    {
      id: "B17",
      title: "All conversations across channels, with usage",
      area: "chat",
      route: "/chat/history",
      nav: "chat",
      crumbs: ["Chat", "All conversations"],
      states: ["ready", "loading", "empty", "error"],
      render: (state) =>
        state === "loading" ? (
          <AllConversationsSkeleton />
        ) : (
          <AllConversationsView
            conversations={state === "empty" ? [] : CONVERSATIONS}
            totals={CONVERSATION_TOTALS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
  ],
}
