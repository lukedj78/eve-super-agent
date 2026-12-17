import { collaborationKindOf, today, type CollaborationMonth, type ContractorContract, type Worker } from './people-data'

type Text = { en: string; it: string }
const t = (en: string, it: string): Text => ({ en, it })

/** The months that hold an engagement back until something is sent, signed or asked for. */
const activatingMonths: CollaborationMonth[] = ['invite-pending', 'invite-expired', 'notice-to-send', 'permit-to-request']

/** Still to activate: an invitation, a notice or a permit missing. */
const isActivating = (worker: Worker) => Boolean(worker.collaboration && activatingMonths.includes(worker.collaboration.month))

const daysTo = (iso: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000)

/**
 * A collaborator's next deadline and how it reads: `expired` once past, `soon` within 15 days (14 at most) when something must be
 * done, `later` after that or for a plain start. A director's term isn't a deadline; a watch with no day (a limit
 * coming close) is `later`.
 */
function deadlineOf(worker: Worker): { date?: string; what: Text; urgency: 'expired' | 'soon' | 'later'; days?: number } | undefined {
  const due = worker.collaboration?.next
  if (!due || collaborationKindOf(worker.contract as ContractorContract) === 'director') return undefined
  if (!due.date) return { what: due.what, urgency: 'later' }
  const days = daysTo(due.date)
  if (days < 0) return { date: due.date, what: due.what, urgency: 'expired', days }
  const start = due.date === worker.startsOn && !isActivating(worker)
  return { date: due.date, what: due.what, urgency: !start && days < 15 ? 'soon' : 'later', days: start ? undefined : days }
}

/** A document a collaborator of this kind must or may hand in, and whether it is in. */
type RecordDocument = { id: string; label: Text; detail: Text; done: boolean; optional?: boolean }

/** A sign the documents agent weighs: `present` is a sign of subordination, otherwise it speaks for autonomy. */
type SubordinationSign = { id: string; label: Text; detail: Text; present: boolean }

/** A document of the ledger: read from the SdI's XML, paid on `paidOn` (or in the run of `scheduledOn`), paid over in the F24 if withheld. */
type LedgerEntry = {
  number: string
  issuedOn: string
  amount: number
  about: Text
  /** The collaborators' month the document belongs to, where it is paid and paid over. */
  month: string
  paidOn?: string
  scheduledOn?: string
  /** The document as November's month holds it (people-contractors.ts), with the decision a person takes on it. */
  documentId?: string
}

type ContractorRecordData = {
  workerId: string
  contract: {
    kind: Text
    object: Text
    from: string
    to: string
    fee: Text
    /** The first fee, before the tranches: what the figures say under the agreed amount. */
    firstFee: number
    payment: Text
    signedBy: string[]
    signedOn: string
    signature: Text
    extended: boolean
  }
  documents: RecordDocument[]
  /** What the law asks to file for this kind, or that it asks nothing. */
  filings: Text
  signs: SubordinationSign[]
  reviewedOn: string
  /** The inbox item where a person decides on the risk, and what the person who decides wants first. */
  decision: { inboxId: string; since: string; text: Text }
  ledger: LedgerEntry[]
  /** The CU of each year: delivered, or being prepared for `due`. */
  cu: { year: number; amount?: number; status: 'delivered' | 'preparing'; due?: string; deliveredOn?: string; detail: Text }[]
}

// Irene Galli, UX designer on the flat-rate scheme: €2,400 a month until October, then the Impianto Bianchi project
// in two tranches of €3,100. Ten transfers in 2026, the last on 12 November; November's two invoices are paid in the
// run of 14 December, the second once a person decides on its €190 of review hours.
const ireneGalli: ContractorRecordData = {
  workerId: 'faro-irene-galli',
  contract: {
    kind: t('Professional services contract · VAT number', 'Contratto di collaborazione professionale · partita IVA'),
    object: t('UX design for the projects; from 1/11 the Impianto Bianchi project', 'UX design per le commesse; dal 1/11 progetto Impianto Bianchi'),
    from: '2026-01-01',
    to: '2026-12-31',
    fee: t('€2,400 a month until 31/10 · from 1/11 two tranches of €3,100', '2.400 € al mese fino al 31/10 · dal 1/11 due tranche da 3.100 €'),
    firstFee: 2400,
    payment: t('on the 12th of the month after the invoice', 'il 12 del mese dopo la fattura'),
    signedBy: ['faro-giulia-negri', 'faro-irene-galli'],
    signedOn: '2025-12-18',
    signature: t('advanced electronic signature', 'firma elettronica avanzata'),
    extended: false,
  },
  documents: [
    { id: 'vat', label: t('VAT number assignment', 'Attribuzione della partita IVA'), detail: t('uploaded on 15/12/2025', 'caricata il 15/12/2025'), done: true },
    { id: 'flat-rate', label: t('Flat-rate scheme declaration', 'Dichiarazione del regime forfettario'), detail: t('on every invoice', 'presente in ogni fattura'), done: true },
    { id: 'fund', label: t('Pension fund: INPS separate fund', 'Cassa: gestione separata INPS'), detail: t('4% surcharge not applied', 'rivalsa del 4% non applicata'), done: true },
    { id: 'iban', label: t('IBAN', 'IBAN'), detail: t('IT·· ···· 4821 · verified', 'IT·· ···· 4821 · verificato'), done: true },
    { id: 'contract', label: t('Signed contract', 'Contratto firmato'), detail: t('PDF with both signatures', 'PDF con le due firme'), done: true },
    { id: 'insurance', label: t('Professional liability insurance', 'Polizza RC professionale'), detail: t('optional · not uploaded', 'facoltativa · non caricata'), done: false, optional: true },
  ],
  filings: t(
    'Mandatory notices: none for a VAT number (no UniLav, no notice to the Labour Inspectorate). Invoices arrive in XML from the SdI.',
    'Comunicazioni obbligatorie: nessuna per la partita IVA (niente UniLav né comunicazione all’Ispettorato). Le fatture arrivano in XML dallo SdI.',
  ),
  signs: [
    { id: 'single-client', label: t('Single client', 'Monocommittenza'), detail: t('In 2026 she invoices Studio Faro only (stated by Irene on 3/11)', 'Nel 2026 fattura solo a Studio Faro (dichiarato da Irene il 3/11)'), present: true },
    { id: 'fixed-hours', label: t('Fixed hours', 'Orari fissi'), detail: t('In the calendar from 9 to 18, Monday to Friday, since March', 'In calendario dalle 9 alle 18, dal lunedì al venerdì, da marzo'), present: true },
    { id: 'fixed-desk', label: t('Fixed desk', 'Postazione fissa'), detail: t('Desk 14 in the studio and an entry badge', 'Scrivania 14 in studio e badge d’ingresso'), present: true },
    { id: 'former-employee', label: t('Not a former employee', 'Non è un’ex dipendente'), detail: t('No employment with Studio Faro in the last 2 years', 'Nessun rapporto di lavoro con Studio Faro negli ultimi 2 anni'), present: false },
    { id: 'per-delivery', label: t('Paid per delivery', 'Compenso a consegna'), detail: t('From 1/11 paid in tranches on the Impianto Bianchi project', 'Dal 1/11 pagata a tranche sul progetto Impianto Bianchi'), present: false },
  ],
  reviewedOn: '2026-11-26',
  decision: {
    inboxId: 'in-faro-galli-risk',
    since: '2026-11-26',
    text: t('Giulia Negri wants to hear the labour consultant Elena Marelli before renewing.', 'Giulia Negri vuole sentire la consulente Elena Marelli prima di rinnovare.'),
  },
  ledger: [
    { number: 'FPR 12/2026', issuedOn: '2026-11-27', amount: 3290, about: t('Impianto Bianchi · second tranche · XML from the SdI', 'Impianto Bianchi · seconda tranche · XML dallo SdI'), month: '2026-11', documentId: 'doc-faro-2026-11-irene-2' },
    { number: 'FPR 11/2026', issuedOn: '2026-11-09', amount: 3100, about: t('Impianto Bianchi · first tranche · XML from the SdI', 'Impianto Bianchi · prima tranche · XML dallo SdI'), month: '2026-12', scheduledOn: '2026-12-14', documentId: 'doc-faro-2026-11-irene-1' },
    ...(
      [
        ['10', '2026-10-30', '2026-11-12', 'October', 'ottobre', '2026-11'],
        ['09', '2026-09-30', '2026-10-12', 'September', 'settembre', '2026-10'],
        ['08', '2026-08-31', '2026-09-14', 'August', 'agosto', '2026-09'],
        ['07', '2026-07-31', '2026-08-12', 'July', 'luglio', '2026-08'],
        ['06', '2026-06-30', '2026-07-13', 'June', 'giugno', '2026-07'],
        ['05', '2026-05-29', '2026-06-12', 'May', 'maggio', '2026-06'],
        ['04', '2026-04-30', '2026-05-12', 'April', 'aprile', '2026-05'],
        ['03', '2026-03-31', '2026-04-13', 'March', 'marzo', '2026-04'],
        ['02', '2026-02-27', '2026-03-12', 'February', 'febbraio', '2026-03'],
        ['01', '2026-01-30', '2026-02-12', 'January', 'gennaio', '2026-02'],
      ] as const
    ).map(([number, issuedOn, paidOn, en, it, month]) => ({ number: `FPR ${number}/2026`, issuedOn, amount: 2400, about: t(`${en}’s fee`, `canone di ${it}`), month, paidOn })),
    { number: 'FPR 06/2025', issuedOn: '2025-11-28', amount: 1200, about: t('November 2025 assignment', 'incarico di novembre 2025'), month: '2025-12', paidOn: '2025-12-12' },
  ],
  cu: [
    { year: 2025, amount: 1200, status: 'delivered', deliveredOn: '2026-03-10', detail: t('CU 2026 form · November 2025 assignment (FPR 06/2025, paid on 12/12/2025) · no withholding · delivered to Irene on 10/3/2026', 'Modello CU 2026 · incarico di novembre 2025 (FPR 06/2025, pagata il 12/12/2025) · nessuna ritenuta · consegnata a Irene il 10/3/2026') },
    { year: 2026, status: 'preparing', due: '2027-03-16', detail: t('The compliance agent’s draft in February · delivered by 16/3/2027 · sent by 30/4/2027 by the labour consultant', 'Bozza dell’Agente adempimenti a febbraio · consegna entro il 16/3/2027 · invio entro il 30/4/2027 dalla consulente') },
  ],
}

const contractorRecords: ContractorRecordData[] = [ireneGalli]

export { activatingMonths, contractorRecords, deadlineOf, isActivating }
export type { ContractorRecordData, LedgerEntry, RecordDocument, SubordinationSign }
