import { collaborationKindOf, workerOf, workers, type CompanyId, type ContractorContract, type PayMonth, type Worker } from './people-data'

type Text = { en: string; it: string }
const t = (en: string, it: string): Text => ({ en, it })

/** Where a document arrives from: the SdI's XML, the contractors' portal (a signed receipt), an agency's invoice. */
type ContractorDocumentSource = 'sdi' | 'portal' | 'agency'

/** One document of a collaborator's month, as the documents agent read it. */
type ContractorDocument = {
  id: string
  companyId: CompanyId
  month: PayMonth
  /** The collaborator; an agency's invoice names the agency and its people instead. */
  workerId?: string
  agency?: { name: string; workerIds: string[] }
  source: ContractorDocumentSource
  /** The document's own number, as written on it: "FPR 12/2026", "23/2026", "07/2026". */
  number: string
  receivedOn: string
  /** What it is for, when the fee is paid in parts: "Impianto Bianchi · second tranche". */
  about?: Text
  amount: number
  /** VAT on top, for an ordinary VAT scheme or an agent: 0.22. */
  vatRate?: number
  /** ENASARCO withheld from an agent's commissions (half the 17%). */
  enasarcoRate?: number
  /** Against the agreed fee: the same, different, or the same with the stamp duty missing. */
  check: 'matches' | 'differs' | 'missing-stamp'
  /** What the documents agent read, said for a document that waits on a person. */
  reading?: Text
  confidence: number
  /** Points the agent couldn't settle: a person reads them first. */
  openPoints?: number
  /** When it is paid, if not in this month's transfers: the contract's own day, or with the suppliers. */
  paidLater?: { on: string; with: 'contract' | 'suppliers' }
}

/** What a person decided on a document that waited: accept the difference, or ask the collaborator. */
type DocumentDecision = 'accepted' | 'clarification-asked'

/** The month of a company's collaborators: documents, payroll engagements, what was paid already, ENASARCO's quarters. */
type ContractorMonthData = {
  companyId: CompanyId
  month: PayMonth
  /** The transfers' debit day. */
  payOn: string
  /** The F24's due day, and the filings' (UniEmens). */
  f24Due: string
  filingsDue: string
  documents: ContractorDocument[]
  /** Paid already this month, on the contract's own day. */
  paidAlready: { workerId: string; number: string; amount: number; on: string; next: { number: string; on: string } }[]
  /** IRPEF withheld on the coordinated collaborators' and directors' payslips (code 1004): from the November payslips (B1). */
  payrollIrpef: number
  /** INPS's separate fund for coordinated collaborators and directors: the rate, two thirds paid by the company. */
  separateFundRate: number
  enasarco: { paid: { quarter: 3; on: string; amount: number }; next: { quarter: 4; due: string; accrued: number } }
  /** The year's F24 of the performers (FPLS): who comes in next and when. */
  performers: { workerId: string; f24: string }
  /** The SEPA file's account and name. */
  account: string
  sepaFile: string
  /** How sure each agent is of its part: the documents read, the transfers, the F24, the filings. */
  confidence: { documents: number; transfers: number; f24: number; filings: number }
}

// Studio Faro's November 2026: nine invoices in XML from the SdI, two receipts signed in the portal and Ponte Lavoro's
// invoice. Irene Galli's contract pays on the 12th of the month after: October's invoice was paid on 12 November,
// November's first tranche goes in the file of 14 December. The agency is paid with the suppliers.
const faroNovember: ContractorMonthData = {
  companyId: 'faro',
  month: '2026-11',
  payOn: '2026-11-30',
  f24Due: '2026-12-16',
  filingsDue: '2026-12-31',
  documents: [
    { id: 'doc-faro-2026-11-irene-2', companyId: 'faro', month: '2026-11', workerId: 'faro-irene-galli', source: 'sdi', number: 'FPR 12/2026', receivedOn: '2026-11-27', about: t('Impianto Bianchi · second tranche', 'Impianto Bianchi · seconda tranche'), amount: 3290, check: 'differs', reading: t('The invoice carries «4 hours of review on 20/11», which the contract doesn’t provide for. Flat-rate scheme with the declaration: no withholding.', 'In fattura ci sono «4 ore di revisione del 20/11», che il contratto non prevede. Regime forfettario con la dichiarazione: nessuna ritenuta.'), confidence: 0.91, openPoints: 1, paidLater: { on: '2026-12-14', with: 'contract' } },
    { id: 'doc-faro-2026-11-laura', companyId: 'faro', month: '2026-11', workerId: 'faro-laura-monti', source: 'sdi', number: '41', receivedOn: '2026-11-27', amount: 1150, check: 'missing-stamp', reading: t('Same amount as agreed, but the €2 stamp duty is missing, due above €77.47 under the flat-rate scheme.', 'Importo uguale al pattuito, ma manca l’imposta di bollo da 2 €, dovuta sopra 77,47 € per il regime forfettario.'), confidence: 0.93 },
    { id: 'doc-faro-2026-11-irene-1', companyId: 'faro', month: '2026-11', workerId: 'faro-irene-galli', source: 'sdi', number: 'FPR 11/2026', receivedOn: '2026-11-09', about: t('first tranche', 'prima tranche'), amount: 3100, check: 'matches', confidence: 0.98, paidLater: { on: '2026-12-14', with: 'contract' } },
    { id: 'doc-faro-2026-11-pietro', companyId: 'faro', month: '2026-11', workerId: 'faro-pietro-sala', source: 'sdi', number: '23/2026', receivedOn: '2026-11-27', amount: 3200, vatRate: 0.22, check: 'matches', confidence: 0.98 },
    { id: 'doc-faro-2026-11-federico', companyId: 'faro', month: '2026-11', workerId: 'faro-federico-zanetti', source: 'sdi', number: '2026/58', receivedOn: '2026-11-26', amount: 3780, vatRate: 0.22, check: 'matches', confidence: 0.97 },
    { id: 'doc-faro-2026-11-sofia', companyId: 'faro', month: '2026-11', workerId: 'faro-sofia-barbieri', source: 'sdi', number: '17', receivedOn: '2026-11-26', amount: 1000, vatRate: 0.22, check: 'matches', confidence: 0.98 },
    { id: 'doc-faro-2026-11-michele', companyId: 'faro', month: '2026-11', workerId: 'faro-michele-costa', source: 'sdi', number: '9/26', receivedOn: '2026-11-27', amount: 3100, check: 'matches', confidence: 0.97 },
    { id: 'doc-faro-2026-11-giulia', companyId: 'faro', month: '2026-11', workerId: 'faro-giulia-ferri', source: 'portal', number: '07/2026', receivedOn: '2026-11-20', amount: 900, check: 'matches', confidence: 0.99 },
    { id: 'doc-faro-2026-11-elisa', companyId: 'faro', month: '2026-11', workerId: 'faro-elisa-colombi', source: 'portal', number: '03/2026', receivedOn: '2026-11-26', amount: 650, check: 'matches', confidence: 0.99 },
    { id: 'doc-faro-2026-11-roberto', companyId: 'faro', month: '2026-11', workerId: 'faro-roberto-villa', source: 'sdi', number: '11/2026', receivedOn: '2026-11-27', amount: 2000, vatRate: 0.22, enasarcoRate: 0.085, check: 'matches', confidence: 0.96 },
    { id: 'doc-faro-2026-11-chiara', companyId: 'faro', month: '2026-11', workerId: 'faro-chiara-fontana-agent', source: 'sdi', number: '2026/22', receivedOn: '2026-11-27', amount: 1200, vatRate: 0.22, enasarcoRate: 0.085, check: 'matches', confidence: 0.96 },
    // Ponte Lavoro's invoice: the hours of its three people in November at their hourly rates, as the attendance has them.
    { id: 'doc-faro-2026-11-agency', companyId: 'faro', month: '2026-11', agency: { name: 'Ponte Lavoro', workerIds: ['faro-fabio-conti', 'faro-silvia-bruno', 'faro-matteo-gallo'] }, source: 'agency', number: '2026/1187', receivedOn: '2026-11-28', amount: 13717.6, check: 'matches', confidence: 0.97, paidLater: { on: '2026-12-27', with: 'suppliers' } },
  ],
  paidAlready: [{ workerId: 'faro-irene-galli', number: 'FPR 10/2026', amount: 2400, on: '2026-11-12', next: { number: 'FPR 11/2026', on: '2026-12-14' } }],
  payrollIrpef: 1842,
  separateFundRate: 0.3503,
  enasarco: { paid: { quarter: 3, on: '2026-11-20', amount: 1632 }, next: { quarter: 4, due: '2027-02-20', accrued: 1088 } },
  performers: { workerId: 'faro-luca-ferrante', f24: '2027-01-16' },
  account: 'IT60 X054 2811 1010 0000 0013 307',
  sepaFile: 'SEPA_StudioFaro_20261130.xml',
  confidence: { documents: 0.95, transfers: 0.96, f24: 0.97, filings: 0.94 },
}

const contractorMonths: ContractorMonthData[] = [faroNovember]

/** A kind of collaborator in the year's CU: how many were paid, what they were paid and withheld, who makes the CU. */
type ContractorYearRow = {
  kind: 'vat' | 'occasional' | 'sales-agent' | 'coordinated-and-directors' | 'intern' | 'agency-worker'
  people: number
  /** Paid from the payslips (B1), not by invoice. */
  fromPayroll?: boolean
  paid?: number
  withheld?: number
  /** ENASARCO for the agents, the separate fund for the payroll's collaborators. */
  contributions?: { enasarco: number } | 'separate-fund'
  cu: 'draft-in-february' | 'from-payroll' | 'by-agency'
}

/** A company's year of collaborators: the CU by kind, the deadlines of the next spring, the 770's months, last year. */
type ContractorYearData = {
  companyId: CompanyId
  year: number
  rows: ContractorYearRow[]
  /** Withheld under codes 1040 and 1038, month by month: paid over in the F24 of the month after. */
  months: { month: string; matches: boolean; f24?: string }[]
  deadlines: { on: string; what: 'cu-all' | 'firr' | 'cu-self-employed' | '770' }[]
  last: { year: number; cuDeliveredOn: string; cuSentBy: string; form770SentOn: string; by: string }
  /** How sure the filings agent is of the CU drafts and of the withholdings matched month by month. */
  confidence: { cu: number; withholdings: number }
}

// Studio Faro's 2026, January to November as paid (the company's ledger): December's payments join in January.
const faroYear: ContractorYearData = {
  companyId: 'faro',
  year: 2026,
  rows: [
    { kind: 'vat', people: 6, paid: 136480, withheld: 13376, cu: 'draft-in-february' },
    { kind: 'occasional', people: 3, paid: 5550, withheld: 1110, cu: 'draft-in-february' },
    { kind: 'sales-agent', people: 2, paid: 35200, withheld: 4048, contributions: { enasarco: 5984 }, cu: 'draft-in-february' },
    { kind: 'coordinated-and-directors', people: 4, fromPayroll: true, paid: 100100, contributions: 'separate-fund', cu: 'from-payroll' },
    { kind: 'intern', people: 1, fromPayroll: true, paid: 2400, withheld: 0, cu: 'from-payroll' },
    { kind: 'agency-worker', people: 3, cu: 'by-agency' },
  ],
  months: [...['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map((month) => ({ month: `2026-${month}`, matches: true })), { month: '2026-11', matches: false, f24: '2026-12-16' }],
  deadlines: [
    { on: '2027-03-16', what: 'cu-all' },
    { on: '2027-03-31', what: 'firr' },
    { on: '2027-04-30', what: 'cu-self-employed' },
    { on: '2027-11-02', what: '770' },
  ],
  last: { year: 2025, cuDeliveredOn: '2026-03-10', cuSentBy: '2026-04-30', form770SentOn: '2026-10-30', by: 'Elena Marelli' },
  confidence: { cu: 0.93, withholdings: 0.98 },
}

const contractorYears: ContractorYearData[] = [faroYear]

/** A collaborator being engaged (artboard R3n): the data of the letter, its signatures, the notice, the documents asked, the invitation. */
type Engagement = {
  id: string
  companyId: CompanyId
  workerId: string
  activity: Text
  place: string
  projectId: string
  /** Who at the company follows the work, and signs the letter for it. */
  contactId: string
  draft: { by: string; at: string }
  letter: { file: string; pages: number; sentOn: string; signed: { workerId: string; at: string }[] }
  /** The notice to the Labour Inspectorate before an occasional job starts, and the fine without it. */
  notice: { due: string; fine: { from: number; to: number } }
  /** The documents asked for, with the day each came. */
  documents: { id: 'identity' | 'tax-code' | 'iban' | 'declaration'; receivedOn?: string; verified?: boolean }[]
  invite: { acceptedAt: string; reminders: boolean }
  /** How sure the collaborators agent is of the data, of the notice it filled in and of the invitation. */
  confidence: { data: number; notice: number; invite: number }
}

// Marco Pasini records the site videos at Impianto Bianchi on 1 and 2 December: an occasional job, the letter signed
// by Giulia Negri on Friday, the notice to the Labour Inspectorate due on Monday 30 November.
const engagements: Engagement[] = [
  {
    id: 'eng-faro-marco-pasini',
    companyId: 'faro',
    workerId: 'faro-marco-pasini',
    activity: t('Audio recording of the site videos', 'Registrazione audio dei video di cantiere'),
    place: 'Cantiere Bianchi, Sesto San Giovanni (MI)',
    projectId: 'SF-031',
    contactId: 'faro-giulia-negri',
    draft: { by: 'faro-elena-rota', at: '2026-11-29T09:40:00+01:00' },
    letter: { file: 'Incarico_Pasini_dic2026.pdf', pages: 2, sentOn: '2026-11-27', signed: [{ workerId: 'faro-giulia-negri', at: '2026-11-27T17:20:00+01:00' }] },
    notice: { due: '2026-11-30', fine: { from: 500, to: 2500 } },
    documents: [{ id: 'identity', receivedOn: '2026-11-27' }, { id: 'tax-code', receivedOn: '2026-11-27', verified: true }, { id: 'iban' }, { id: 'declaration' }],
    invite: { acceptedAt: '2026-11-27T18:05:00+01:00', reminders: true },
    confidence: { data: 0.94, notice: 0.95, invite: 0.94 },
  },
]

const cents = (value: number) => Math.round(value * 100) / 100

/** The withholding on a document: the collaborator's rate (20%, 11.5% on half the commissions); none for the flat rate. */
const withholdingOf = (document: ContractorDocument, worker?: Worker) => (worker?.fee ? cents(document.amount * worker.fee.withholding) : 0)

/** What a transfer pays: the amount, VAT on top, less the withholding and ENASARCO; a receipt adds the €2 stamp duty the company bears. */
function netOf(document: ContractorDocument) {
  const worker = document.workerId ? workerOf(document.workerId) : undefined
  const vat = cents(document.amount * (document.vatRate ?? 0))
  const withholding = withholdingOf(document, worker)
  const enasarco = cents(document.amount * (document.enasarcoRate ?? 0))
  const stamp = document.source === 'portal' ? 2 : 0
  return { vat, withholding, enasarco, stamp, net: cents(document.amount + vat - withholding - enasarco + stamp) }
}

/**
 * What a month adds up to, from its documents and the collaborators: what waits, what matches, who is paid with the
 * payslips, the transfers (matched documents not paid on another day), the F24's lines and the filings.
 */
function monthSummaryOf<Document extends ContractorDocument>(month: Omit<ContractorMonthData, 'documents'> & { documents: Document[] }) {
  const kindOf = (document: ContractorDocument) => {
    const worker = document.workerId ? workerOf(document.workerId) : undefined
    return worker ? collaborationKindOf(worker.contract as ContractorContract) : 'agency-worker'
  }
  const toDecide = month.documents.filter((document) => document.check !== 'matches')
  const matching = month.documents.filter((document) => document.check === 'matches')
  const transfers = matching.filter((document) => !document.paidLater).map((document) => ({ document, ...netOf(document) }))
  const inPayroll = workers.filter((worker) => worker.companyId === month.companyId && worker.collaboration?.month === 'in-payroll')
  const parasubordinate = inPayroll.filter((worker) => worker.contract === 'coordinated' || worker.contract === 'director')
  const withheldBy = (kinds: string[]) => transfers.filter((one) => kinds.includes(kindOf(one.document)))
  const selfEmployed = withheldBy(['vat', 'occasional']).filter((one) => one.withholding > 0)
  const agents = withheldBy(['sales-agent'])
  const fundBase = cents(parasubordinate.reduce((sum, worker) => sum + (worker.fee?.amount ?? 0), 0))
  const fund = cents(fundBase * month.separateFundRate)
  const f24 = [
    { code: '1040', amount: cents(selfEmployed.reduce((sum, one) => sum + one.withholding, 0)), workerIds: selfEmployed.map((one) => one.document.workerId!) },
    { code: '1038', amount: cents(agents.reduce((sum, one) => sum + one.withholding, 0)), workerIds: agents.map((one) => one.document.workerId!) },
    { code: '1004', amount: month.payrollIrpef, workerIds: parasubordinate.map((worker) => worker.id) },
    { code: 'CXX', amount: fund, workerIds: parasubordinate.map((worker) => worker.id), company: cents((fund * 2) / 3), collaborators: cents(fund / 3) },
  ]
  const occasional = workers.filter((worker) => worker.companyId === month.companyId && worker.contract === 'occasional' && worker.status !== 'starting')
  const closest = occasional.reduce<Worker | undefined>((top, worker) => ((worker.collaboration?.threshold?.used ?? 0) > (top?.collaboration?.threshold?.used ?? 0) ? worker : top), undefined)
  return {
    toDecide,
    matching,
    transfers,
    transfersTotal: cents(transfers.reduce((sum, one) => sum + one.net, 0)),
    inPayroll,
    payrollBase: cents(inPayroll.reduce((sum, worker) => sum + (worker.fee?.amount ?? 0), 0)),
    parasubordinate,
    fundBase,
    f24,
    f24Total: cents(f24.reduce((sum, line) => sum + line.amount, 0)),
    occasionalOver: occasional.filter((worker) => (worker.collaboration?.threshold?.used ?? 0) > 5000),
    occasionalClosest: closest,
    bySource: { sdi: month.documents.filter((one) => one.source === 'sdi').length, portal: month.documents.filter((one) => one.source === 'portal').length, agency: month.documents.filter((one) => one.source === 'agency').length },
  }
}

export { contractorMonths, contractorYears, engagements, monthSummaryOf, netOf, withholdingOf }
export type { ContractorDocument, ContractorDocumentSource, Engagement, ContractorMonthData, ContractorYearData, ContractorYearRow, DocumentDecision }
