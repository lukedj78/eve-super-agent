"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import { useRouter } from "@/i18n/navigation"
import { endCall, startCall } from "@/lib/voice/actions"
import type { VoicePage } from "@/lib/voice/data"
import {
  createVoiceEngine,
  type VoiceActivity,
  type VoiceApproval,
  type VoiceConnection,
} from "@/lib/voice/engine"

import { CallView, type CallLine, type CallPhase } from "./c1-call"
import { ApprovalPrompt } from "./c2-call-approval"

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`

/**
 * The call screen (C1) with its call: Start asks the browser for the microphone, the server records the call, and the
 * voice engine carries it; the head counts the time to the cap, which ends the call. While Eve waits on an approval,
 * the transcript ends on it (C2) until the person says or taps an answer. When voice is not set up here, the page says
 * what is missing and who can change it.
 */
export function VoiceScreen({
  ready,
  engine: kind,
  missing,
  manager,
  minutes,
}: VoicePage) {
  const t = useTranslations("Screens.C1")
  const c2 = useTranslations("Screens.C2")
  const chatT = useTranslations("Chat.interaction")
  const router = useRouter()
  const [phase, setPhase] = useState<CallPhase>("idle")
  const [lines, setLines] = useState<CallLine[]>([])
  const [activity, setActivity] = useState<VoiceActivity>("listening")
  const [muted, setMuted] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [capReached, setCapReached] = useState(false)
  const [failed, setFailed] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [approval, setApproval] = useState<VoiceApproval | null>(null)
  // Where the approval sits in the transcript: after the lines said before Eve asked.
  const [promptAt, setPromptAt] = useState(0)
  const said = useRef(0)
  const voiceEngine = useMemo(
    () =>
      kind
        ? createVoiceEngine(kind, {
            title: chatT("approval.title"),
            ask: c2("listening"),
            unclear: (heard) => c2("unclear", { heard }),
          })
        : null,
    [kind, c2, chatT]
  )
  const call = useRef<{
    id: string
    connection?: VoiceConnection
    stream: MediaStream
  } | null>(null)
  const cap = minutes * 60

  const finish = (reason: "hung-up" | "cap" | "dropped") => {
    const current = call.current
    call.current = null
    if (!current) return
    current.connection?.end()
    for (const track of current.stream.getTracks()) track.stop()
    setPhase("ended")
    setMuted(false)
    if (reason === "cap") setCapReached(true)
    if (reason === "dropped") setFailed(true)
    void endCall(current.id, reason)
  }

  useEffect(() => {
    if (phase !== "live") return
    const timer = window.setInterval(
      () => setSeconds((value) => Math.min(cap, value + 1)),
      1000
    )
    return () => window.clearInterval(timer)
  }, [phase, cap])

  const finishing = useRef(finish)
  useEffect(() => {
    finishing.current = finish
  })

  useEffect(() => {
    if (phase === "live" && seconds >= cap) finishing.current("cap")
  }, [phase, seconds, cap])

  // Leaving the page hangs up.
  useEffect(() => () => finishing.current("hung-up"), [])

  const start = async () => {
    if (!voiceEngine || call.current) return
    setFailed(false)
    setCapReached(false)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setBlocked(true)
      return
    }
    setBlocked(false)
    setPhase("connecting")
    setLines([])
    setSeconds(0)
    setApproval(null)
    said.current = 0
    const started = await startCall()
    if (!started.ok) {
      for (const track of stream.getTracks()) track.stop()
      setPhase("ended")
      setFailed(true)
      return
    }
    call.current = { id: started.id, stream }
    try {
      call.current.connection = await voiceEngine.connect(started.id, stream, {
        onLine: (line) => {
          said.current += 1
          setLines((current) => [
            ...current,
            { id: `${current.length}`, ...line },
          ])
        },
        onActivity: setActivity,
        onApproval: (next) => {
          if (next?.status === "waiting") setPromptAt(said.current)
          setApproval(next)
        },
        onDrop: () => finish("dropped"),
      })
      setPhase("live")
    } catch {
      finish("dropped")
    }
  }

  if (!ready) {
    const description = missing.module
      ? manager
        ? t("missing.moduleManager")
        : t("missing.moduleMember")
      : t("missing.engine")
    return (
      <CallView
        phase="idle"
        lines={[]}
        elapsed={clock(0)}
        limit={clock(cap)}
        used={0}
        minutes={minutes}
        notConfigured
        notConfiguredDescription={description}
        notConfiguredAction={
          missing.module && manager ? (
            <Button
              variant="outline"
              onClick={() => router.push("/admin/capabilities")}
            >
              <Icon name="shapes" />
              {t("openCapabilities")}
            </Button>
          ) : undefined
        }
        onOpenChat={() => router.push("/chat")}
      />
    )
  }

  const view = {
    phase,
    lines,
    elapsed: clock(seconds),
    limit: clock(cap),
    used: Math.round((seconds / cap) * 100),
    minutes,
    activity,
    muted,
    microphoneBlocked: blocked,
    capReached,
    error: failed ? {} : undefined,
    onStart: () => void start(),
    onEnd: () => finish("hung-up"),
    onMutedChange: (next: boolean) => {
      setMuted(next)
      call.current?.connection?.setMuted(next)
    },
    onSendText: (text: string) => call.current?.connection?.sendText(text),
    onRetry: () => void start(),
    onOpenChat: () => router.push("/chat"),
  }
  // The prompt joins the same CallView, so the bar (and what the person is typing) stays as it is.
  const open = approval?.status === "waiting" || approval?.status === "unclear"
  return (
    <CallView
      {...view}
      promptAt={promptAt}
      prompt={
        approval ? (
          <ApprovalPrompt
            approval={approval}
            onApprove={
              open
                ? () => call.current?.connection?.answer("approve")
                : undefined
            }
            onReject={
              open
                ? () => call.current?.connection?.answer("reject")
                : undefined
            }
          />
        ) : undefined
      }
    />
  )
}
