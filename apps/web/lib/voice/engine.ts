// The voice engine the call screen (C1) talks through: it hears the person, sends each thing they say to the call's
// turn route (app/api/voice/[id]/turn), which passes it to Eve, and speaks Eve's answers back. Which way it hears comes
// from the deployment (lib/voice/engine-kind.ts): the browser's own speech recognition, or a recording per thing said
// that the server transcribes. Eve's answers are spoken by the browser either way. While Eve waits on an approval (C2)
// the engine reports it, and the person answers by saying "approve" or "reject" or by tapping.

import type { VoicePending } from "@eve-super-agent/db"

import type { VoiceTurn } from "@/app/api/voice/[id]/turn/route"

import type { VoiceEngineKind } from "./engine-kind"

export type { VoiceEngineKind }

export type VoiceActivity = "listening" | "thinking" | "talking"

/** The approval a call waits on, as C2 shows it. */
export type VoiceApproval = {
  title: string
  detail: string
  status: "waiting" | "unclear" | "approved" | "rejected"
  answeredBy?: "voice" | "tap"
  heard?: string
}

export type VoiceConnection = {
  setMuted: (muted: boolean) => void
  sendText: (text: string) => void
  /** A tap on Approve or Reject. */
  answer: (choice: "approve" | "reject") => void
  end: () => void
}

export type VoiceHandlers = {
  onLine: (line: { speaker: "you" | "eve"; text: string }) => void
  onActivity: (activity: VoiceActivity) => void
  onApproval: (approval: VoiceApproval | null) => void
  /** The engine lost the call. */
  onDrop: () => void
}

/** What Eve says aloud that is not one of her answers: how to answer an approval, and what she did not catch. */
export type VoicePhrases = {
  /** The approval's title when Eve gives none. */
  title: string
  ask: string
  unclear: (heard: string) => string
}

export type VoiceEngine = {
  connect: (
    callId: string,
    stream: MediaStream,
    handlers: VoiceHandlers
  ) => Promise<VoiceConnection>
}

type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult:
    | ((event: {
        resultIndex: number
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
      }) => void)
    | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  start: () => void
  abort: () => void
}

type RecognitionConstructor = new () => Recognition

function recognitionClass(): RecognitionConstructor | null {
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

/** Eve's answer as it reads aloud: no markdown marks, no code. */
export function spokenOf(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-*+]|\d+\.|#{1,6})\s+/gm, "")
    .replace(/[*_~>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

// Quiet below this level (0 to 1, root mean square); a thing said ends after this much quiet.
const SPEECH_LEVEL = 0.02
const QUIET_MS = 900
const SHORTEST_MS = 400

export function createVoiceEngine(
  kind: VoiceEngineKind,
  phrases: VoicePhrases
): VoiceEngine {
  return {
    async connect(callId, stream, handlers) {
      const lang = document.documentElement.lang || "en"
      let live = true
      let muted = false
      let busy = false
      let pending: VoiceTurn["pending"] = null

      const speak = (text: string) =>
        new Promise<void>((resolve) => {
          const said = spokenOf(text)
          if (!said || !("speechSynthesis" in window)) return resolve()
          const utterance = new SpeechSynthesisUtterance(said)
          utterance.lang = lang
          utterance.onend = () => resolve()
          utterance.onerror = () => resolve()
          window.speechSynthesis.speak(utterance)
        })

      const approvalOf = (
        waiting: VoicePending,
        status: VoiceApproval["status"],
        extra: Partial<VoiceApproval> = {}
      ): VoiceApproval => ({
        title: waiting.title || phrases.title,
        detail: waiting.detail,
        status,
        ...extra,
      })

      const turn = async (
        body: FormData | { text?: string; answer?: string }
      ) => {
        if (!live) return
        busy = true
        hearing.pause()
        handlers.onActivity("thinking")
        try {
          const response = await fetch(`/api/voice/${callId}/turn`, {
            method: "POST",
            ...(body instanceof FormData
              ? { body }
              : {
                  body: JSON.stringify(body),
                  headers: { "content-type": "application/json" },
                }),
          })
          if (response.status === 404 || response.status === 401) {
            handlers.onDrop()
            return
          }
          if (!response.ok) return
          const result = (await response.json()) as VoiceTurn
          if (!live) return
          if (result.heard && body instanceof FormData)
            handlers.onLine({ speaker: "you", text: result.heard })
          handlers.onActivity("talking")
          if (result.unclear && pending) {
            handlers.onApproval(
              approvalOf(pending, "unclear", { heard: result.heard })
            )
            await speak(phrases.unclear(result.heard ?? ""))
            return
          }
          if (result.answer && pending)
            handlers.onApproval(
              approvalOf(
                pending,
                result.answer.choice === "approve" ? "approved" : "rejected",
                { answeredBy: result.answer.by }
              )
            )
          if (result.reply) {
            handlers.onLine({ speaker: "eve", text: spokenOf(result.reply) })
            await speak(result.reply)
          }
          pending = result.pending
          if (pending) {
            handlers.onApproval(approvalOf(pending, "waiting"))
            await speak(`${pending.detail}. ${phrases.ask}`)
          }
        } catch {
          // A turn that did not reach Eve leaves the call open: the person can say it again.
        } finally {
          busy = false
          if (live) {
            handlers.onActivity("listening")
            hearing.resume()
          }
        }
      }

      const hearing = kind === "browser" ? browserHearing() : recordedHearing()

      // The browser's own recognition: each final result is one thing said.
      function browserHearing() {
        const Recognition = recognitionClass()
        let recognition: Recognition | null = null
        let running = false
        const start = () => {
          if (!recognition || running || !live || muted || busy) return
          running = true
          try {
            recognition.start()
          } catch {
            running = false
          }
        }
        if (Recognition) {
          recognition = new Recognition()
          recognition.lang = lang
          recognition.continuous = true
          recognition.interimResults = false
          recognition.onresult = (event) => {
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const result = event.results[i]
              const text = result?.isFinal ? result[0].transcript.trim() : ""
              if (text) {
                handlers.onLine({ speaker: "you", text })
                void turn({ text })
              }
            }
          }
          recognition.onend = () => {
            running = false
            start()
          }
          // Without recognition (blocked, or no service) the call goes on by keyboard.
          recognition.onerror = (event) => {
            if (event.error !== "no-speech" && event.error !== "aborted")
              recognition = null
          }
        }
        return {
          pause: () => recognition?.abort(),
          resume: start,
          stop: () => {
            recognition?.abort()
            recognition = null
          },
        }
      }

      // A recording per thing said, cut at the first quiet after speech, and transcribed on the server.
      function recordedHearing() {
        const context = new AudioContext()
        const analyser = context.createAnalyser()
        analyser.fftSize = 1024
        context.createMediaStreamSource(stream).connect(analyser)
        const samples = new Float32Array(analyser.fftSize)
        let recorder: MediaRecorder | null = null
        let chunks: Blob[] = []
        let speakingSince = 0
        let quietSince = 0
        let paused = false
        const timer = window.setInterval(() => {
          if (!live || muted || busy || paused) return
          analyser.getFloatTimeDomainData(samples)
          let sum = 0
          for (const sample of samples) sum += sample * sample
          const level = Math.sqrt(sum / samples.length)
          const now = performance.now()
          if (level > SPEECH_LEVEL) {
            quietSince = 0
            if (!recorder) {
              speakingSince = now
              chunks = []
              recorder = new MediaRecorder(stream)
              recorder.ondataavailable = (event) => chunks.push(event.data)
              const started = speakingSince
              recorder.onstop = () => {
                const blob = new Blob(chunks, { type: chunks[0]?.type })
                if (performance.now() - started < SHORTEST_MS + QUIET_MS) return
                const form = new FormData()
                form.set("audio", blob, "said.webm")
                void turn(form)
              }
              recorder.start()
            }
          } else if (recorder) {
            quietSince ||= now
            if (now - quietSince > QUIET_MS) {
              recorder.stop()
              recorder = null
            }
          }
        }, 100)
        return {
          pause: () => {
            paused = true
          },
          resume: () => {
            paused = false
          },
          stop: () => {
            window.clearInterval(timer)
            if (recorder?.state === "recording") {
              recorder.onstop = null
              recorder.stop()
            }
            void context.close()
          },
        }
      }

      handlers.onActivity("listening")
      hearing.resume()

      return {
        setMuted: (next) => {
          muted = next
          for (const track of stream.getAudioTracks()) track.enabled = !next
          if (next) hearing.pause()
          else hearing.resume()
        },
        sendText: (text) => {
          handlers.onLine({ speaker: "you", text })
          void turn({ text })
        },
        answer: (choice) => void turn({ answer: choice }),
        end: () => {
          live = false
          hearing.stop()
          if ("speechSynthesis" in window) window.speechSynthesis.cancel()
        },
      }
    },
  }
}
