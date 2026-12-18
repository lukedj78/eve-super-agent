"use client"

import { CallSkeleton, CallView } from "@/components/screens/voice/c1-call"
import { CallApprovalView } from "@/components/screens/voice/c2-call-approval"

import {
  CALL_APPROVAL,
  CALL_ERROR,
  CALL_LINES,
  CALL_TIME,
  CALL_TIME_CAP,
} from "../fixtures/voice"
import type { BoardArea } from "../registry"

const noop = () => {}

export const VOICE: BoardArea = {
  key: "voice",
  label: "C · Voice",
  entries: [
    {
      id: "C1",
      panel: true,
      title: "Call screen",
      area: "voice",
      route: "/voice",
      nav: "voice",
      crumbs: ["Chat", "Voice call"],
      states: [
        "ready",
        "loading",
        "empty",
        "error",
        "extra-microphone-blocked",
        "extra-connecting",
        "extra-muted",
        "extra-time-cap",
        "extra-not-configured",
      ],
      render: (state) => {
        if (state === "loading") return <CallSkeleton />
        const live = {
          phase: "live" as const,
          lines: CALL_LINES.slice(0, 4),
          ...CALL_TIME,
          onStart: noop,
          onEnd: noop,
          onMutedChange: noop,
          onSendText: noop,
          onRetry: noop,
          onOpenChat: noop,
        }
        switch (state) {
          case "empty":
            return <CallView {...live} phase="idle" lines={[]} />
          case "extra-microphone-blocked":
            return (
              <CallView {...live} phase="idle" lines={[]} microphoneBlocked />
            )
          case "extra-connecting":
            return (
              <CallView
                {...live}
                phase="connecting"
                lines={[]}
                elapsed="00:00"
                used={0}
              />
            )
          case "extra-muted":
            return <CallView {...live} muted />
          case "extra-time-cap":
            return (
              <CallView
                {...live}
                {...CALL_TIME_CAP}
                lines={CALL_LINES}
                phase="ended"
                capReached
              />
            )
          case "extra-not-configured":
            return <CallView {...live} notConfigured />
          case "error":
            return <CallView {...live} phase="ended" error={CALL_ERROR} />
          default:
            return <CallView {...live} lines={CALL_LINES} activity="talking" />
        }
      },
    },
    {
      id: "C2",
      panel: true,
      title: "Call with approval prompt",
      area: "voice",
      route: "/voice",
      nav: "voice",
      crumbs: ["Chat", "Voice call"],
      states: [
        "ready",
        "extra-unclear",
        "extra-approved-by-voice",
        "extra-rejected-by-tap",
      ],
      render: (state) => (
        <CallApprovalView
          phase="live"
          lines={CALL_LINES.slice(2, 5)}
          {...CALL_TIME}
          elapsed="03:12"
          used={32}
          onStart={noop}
          onEnd={noop}
          onMutedChange={noop}
          onApprove={noop}
          onReject={noop}
          approval={
            state === "extra-unclear"
              ? { ...CALL_APPROVAL, status: "unclear", heard: "a proof" }
              : state === "extra-approved-by-voice"
                ? { ...CALL_APPROVAL, status: "approved", answeredBy: "voice" }
                : state === "extra-rejected-by-tap"
                  ? { ...CALL_APPROVAL, status: "rejected", answeredBy: "tap" }
                  : CALL_APPROVAL
          }
          activity={
            state === "extra-approved-by-voice" ||
            state === "extra-rejected-by-tap"
              ? "talking"
              : "listening"
          }
        />
      ),
    },
  ],
}
