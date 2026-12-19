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
  webLink: string
  webLinkNote: string
  approvedOnWeb: (time: string) => string
  /** A phone proved by texting its code (T6 defect, M-14). */
  phoneProved: string
  /** A text from the phone being proved that is not its code, or a code that ran out. */
  phoneCodeWrong: string
  /** A sign-in texted from the proved phone (A4): the browser that showed the code is signed in. */
  signInApproved: (time: string) => string
  /** A sign-in code that no browser is waiting with, or one that ran out. */
  signInUnknown: string
  /** Too many sign-in codes that matched nothing: this phone's sign-in texts pause. */
  signInBlocked: string
  declinedOnWeb: (time: string) => string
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
    webLink: "Answer on the web",
    webLinkNote: "Opens in Eve on the web, signed in as you",
    approvedOnWeb: (time: string) => `Approved on the web at ${time}`,
    phoneProved:
      "Your phone is proved. From now on Eve answers your texts to this number.",
    phoneCodeWrong:
      "That is not the code, or it ran out. Get a new code on the Agent number page and text it again.",
    signInApproved: (time: string) =>
      `Signed in on the web at ${time}. If that was not you, sign out of every device in Settings, Account.`,
    signInUnknown:
      "No sign-in is waiting with that code, or it ran out. Open the sign-in page again for a new one.",
    signInBlocked:
      "Too many sign-in codes that did not match. Try again in ten minutes.",
    declinedOnWeb: (time: string) => `Declined on the web at ${time}`,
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
    webLink: "Rispondi sul web",
    webLinkNote: "Si apre in Eve sul web, con il tuo accesso",
    approvedOnWeb: (time: string) => `Approvato sul web alle ${time}`,
    phoneProved:
      "Il tuo telefono è provato. Da ora Eve risponde ai tuoi messaggi a questo numero.",
    phoneCodeWrong:
      "Non è il codice, oppure è scaduto. Chiedi un nuovo codice nella pagina Numero dell'agente e mandalo di nuovo.",
    signInApproved: (time: string) =>
      `Accesso al web fatto alle ${time}. Se non sei stato tu, esci da tutti i dispositivi in Impostazioni, Account.`,
    signInUnknown:
      "Nessun accesso aspetta questo codice, oppure è scaduto. Apri di nuovo la pagina di accesso per averne uno nuovo.",
    signInBlocked: "Troppi codici di accesso sbagliati. Riprova tra dieci minuti.",
    declinedOnWeb: (time: string) => `Rifiutato sul web alle ${time}`,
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
