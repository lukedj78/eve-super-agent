import "server-only"

// Which voice engine this deployment runs (C1), from EVE_VOICE:
// - "browser": the person's browser hears them and speaks Eve's answers (Web Speech). Nothing is billed here.
// - "gateway": the browser records each thing the person says and the server transcribes it through the AI Gateway
//   (billed on the Gateway key); the browser still speaks Eve's answers.
// Unset, or "gateway" without a Gateway credential, means no engine: the page says voice is not set up.

export type VoiceEngineKind = "browser" | "gateway"

export function voiceEngineKind(): VoiceEngineKind | null {
  const kind = process.env.EVE_VOICE
  if (kind === "browser") return "browser"
  if (
    kind === "gateway" &&
    (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN)
  )
    return "gateway"
  return null
}

/** The model the Gateway transcribes with; EVE_VOICE_MODEL changes it. */
export const transcriptionModel = () =>
  process.env.EVE_VOICE_MODEL ?? "openai/whisper-1"
