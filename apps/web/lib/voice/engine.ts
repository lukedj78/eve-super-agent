// The voice engine the call screen (C1) talks through: it carries the microphone to a speech model and Eve's answers
// back, line by line. The agent's voice channel (roadmap P-8) registers it here; until then there is none, the page
// says voice is not set up on this deployment, and no call can start. Nothing here calls a model.

export type VoiceActivity = "listening" | "thinking" | "talking"

export type VoiceConnection = {
  setMuted: (muted: boolean) => void
  sendText: (text: string) => void
  end: () => void
}

export type VoiceHandlers = {
  onLine: (line: { speaker: "you" | "eve"; text: string }) => void
  onActivity: (activity: VoiceActivity) => void
  /** The engine lost the call. */
  onDrop: () => void
}

export type VoiceEngine = {
  connect: (
    callId: string,
    stream: MediaStream,
    handlers: VoiceHandlers
  ) => Promise<VoiceConnection>
}

export const voiceEngine: VoiceEngine | null = null
