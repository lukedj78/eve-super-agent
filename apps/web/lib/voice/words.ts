// The two words a call listens for while Eve waits on an approval (C2): the whole thing said has to be one of them,
// in English or Italian, so a sentence that only contains "approve" is asked again.

export type VoiceChoice = "approve" | "reject"

const WORDS: Record<string, VoiceChoice> = {
  approve: "approve",
  approva: "approve",
  approvo: "approve",
  reject: "reject",
  rifiuta: "reject",
  rifiuto: "reject",
}

export function choiceOf(said: string | undefined): VoiceChoice | null {
  const word = (said ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\s]/gu, "")
    .trim()
  return WORDS[word] ?? null
}
