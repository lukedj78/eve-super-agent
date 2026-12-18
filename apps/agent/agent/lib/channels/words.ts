// The words Eve itself writes on a channel (area I), beside what the model says: labels, notes, buttons. They follow
// the boards (apps/web/messages/screens/channels.*.json) word for word, in the person's language when the service says
// it (a Slack profile's locale), else English. The model writes its own answers in the language the person wrote in.

export type ChannelLocale = "en" | "it"

export type ChannelWords = {
  sources: string
  open: string
  approvers: (who: string) => string
  expires: (when: string) => string
  filesChanged: (n: number) => string
  behind: (n: number) => string
  status: Record<"working" | "passing" | "failing", string>
  openPr: string
  fullDiff: string
  openPrAsk: string
  notMember: string
}

const WORDS: Record<ChannelLocale, ChannelWords> = {
  en: {
    sources: "Sources",
    open: "Open in Eve",
    approvers: (who: string) => `Only ${who} can approve.`,
    expires: (when: string) => `The request expires ${when}.`,
    filesChanged: (n: number) =>
      n === 1 ? "1 file changed" : `${n} files changed`,
    behind: (n: number) =>
      n === 1 ? "1 commit behind main" : `${n} commits behind main`,
    status: {
      working: "Working",
      passing: "Tests pass",
      failing: "Tests fail",
    },
    openPr: "Open pull request",
    fullDiff: "Show full diff",
    openPrAsk: "Open the pull request for this change.",
    notMember:
      "Eve answers only the people of the workspace it is installed for. Ask an admin to add you, with the email of this account.",
  },
  it: {
    sources: "Fonti",
    open: "Apri in Eve",
    approvers: (who: string) => `Possono approvare solo ${who}.`,
    expires: (when: string) => `La richiesta scade ${when}.`,
    filesChanged: (n: number) =>
      n === 1 ? "1 file modificato" : `${n} file modificati`,
    behind: (n: number) =>
      n === 1
        ? "1 commit indietro rispetto a main"
        : `${n} commit indietro rispetto a main`,
    status: {
      working: "Al lavoro",
      passing: "Test superati",
      failing: "Test non superati",
    },
    openPr: "Apri la pull request",
    fullDiff: "Mostra tutte le modifiche",
    openPrAsk: "Apri la pull request per questa modifica.",
    notMember:
      "Eve risponde solo alle persone del workspace in cui è installata. Chiedi a un admin di aggiungerti, con l'email di questo account.",
  },
}

/** "it-IT", "it", "en_US"… to a language the channel words have; English otherwise. */
export function channelLocale(value: unknown): ChannelLocale {
  return typeof value === "string" && /^it(?:[-_]|$)/i.test(value) ? "it" : "en"
}

export const wordsFor = (locale: ChannelLocale): ChannelWords => WORDS[locale]

/** A deadline in words for the channel: "on 19 Dec at 14:30 UTC". Slack's own date token shows it in each reader's zone. */
export function slackDate(iso: string, fallback: string): string {
  const seconds = Math.floor(Date.parse(iso) / 1000)
  return Number.isFinite(seconds)
    ? `<!date^${seconds}^{date_short_pretty} {time}|${fallback}>`
    : fallback
}
