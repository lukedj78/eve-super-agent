import type { AgentId, CompanyId, Text } from './people-data'

const t = (en: string, it: string): Text => ({ en, it })

type AgentJob = {
  id: string
  companyId: CompanyId
  agent: AgentId
  /** `held`: waiting in the queue of an agent that is switched off, until it is switched on again. */
  stage: 'queued' | 'running' | 'held'
  title: Text
  /** When a queued job starts ("9:00"), in the company's time. */
  startsAt?: string
  /** A running job's steps done and in all. */
  progress?: { done: number; total: number }
  /** What a running job waits for. */
  waitingFor?: Text
}

/** An agent that stopped on something it could not do by itself: the job a person sees on the summary. */
type AgentException = {
  id: string
  companyId: CompanyId
  agent: AgentId
  at: string
  title: Text
  detail: Text
  /** The same, short enough for a phone. */
  short?: { title: Text; detail: Text }
}

const agentJobs: AgentJob[] = [
  { id: 'job-lumen-timesheet', companyId: 'lumen', agent: 'attendance', stage: 'queued', title: t('November timesheet · Assembly', 'Cartellino di novembre · Montaggio'), startsAt: '9:00' },
  { id: 'job-lumen-gritti', companyId: 'lumen', agent: 'hiring', stage: 'queued', title: t('Draft extension for Matteo Gritti', 'Bozza della proroga di Matteo Gritti'), startsAt: '10:00' },
  { id: 'job-lumen-f24-codes', companyId: 'lumen', agent: 'filings', stage: 'queued', title: t('November F24: tax codes', 'F24 di novembre: codici tributo'), startsAt: '11:30' },
  { id: 'job-lumen-expenses', companyId: 'lumen', agent: 'expenses', stage: 'queued', title: t('Check 3 new expense reports', 'Controllo di 3 note spese nuove'), startsAt: '12:00' },
  { id: 'job-lumen-documents', companyId: 'lumen', agent: 'documents', stage: 'queued', title: t('Read the 4 documents uploaded this morning', 'Lettura dei 4 documenti caricati stamattina'), startsAt: '12:30' },
  { id: 'job-lumen-replies', companyId: 'lumen', agent: 'attendance', stage: 'queued', title: t('Close the anomalies that got a reply', 'Chiusura delle anomalie con risposta'), startsAt: '13:00' },
  { id: 'job-lumen-safety', companyId: 'lumen', agent: 'compliance', stage: 'queued', title: t('Update the safety deadlines', 'Aggiornamento delle scadenze sicurezza'), startsAt: '14:00' },
  { id: 'job-lumen-bonus', companyId: 'lumen', agent: 'savings', stage: 'queued', title: t('Check the result bonus', 'Verifica del premio di risultato'), startsAt: '14:30' },
  { id: 'job-lumen-sepa', companyId: 'lumen', agent: 'payments', stage: 'queued', title: t('SEPA file for the collaborators', 'File SEPA dei collaboratori'), startsAt: '15:00' },
  { id: 'job-lumen-colombo', companyId: 'lumen', agent: 'onboarding', stage: 'queued', title: t('Plan Sara Colombo’s first day', 'Primo giorno di Sara Colombo'), startsAt: '15:30' },
  { id: 'job-lumen-headcount', companyId: 'lumen', agent: 'analyst', stage: 'queued', title: t('December headcount summary', 'Riepilogo dell’organico di dicembre'), startsAt: '16:00' },
  { id: 'job-lumen-recalc', companyId: 'lumen', agent: 'payroll', stage: 'queued', title: t('Recalculate the payslips after the changes', 'Ricalcolo dei cedolini dopo le variazioni'), startsAt: '17:00' },
  { id: 'job-lumen-preview', companyId: 'lumen', agent: 'payroll', stage: 'running', title: t('Preview of the November payslips', 'Anteprima dei cedolini di novembre'), progress: { done: 31, total: 42 } },
  { id: 'job-lumen-certificates', companyId: 'lumen', agent: 'documents', stage: 'running', title: t('Reading 6 medical certificates', 'Lettura di 6 certificati medici'), progress: { done: 4, total: 6 } },
  { id: 'job-lumen-forklift', companyId: 'lumen', agent: 'compliance', stage: 'running', title: t('Forklift course for 3 people', 'Corso carrellisti per 3 persone'), progress: { done: 1, total: 3 }, waitingFor: t('choosing the date', 'sceglie la data') },
  { id: 'job-lumen-held-laptop', companyId: 'lumen', agent: 'devices', stage: 'held', title: t('Laptop for Sara Colombo, starting 1/12', 'Portatile per Sara Colombo, inizio 1/12') },
  { id: 'job-lumen-held-phone', companyId: 'lumen', agent: 'devices', stage: 'held', title: t('Return of Mauro Pesenti’s phone', 'Restituzione del telefono di Mauro Pesenti') },
  { id: 'job-lumen-held-cad', companyId: 'lumen', agent: 'devices', stage: 'held', title: t('Renewal of 6 CAD licences', 'Rinnovo di 6 licenze CAD') },
]

const agentExceptions: AgentException[] = [
  {
    id: 'ex-lumen-terminal',
    companyId: 'lumen',
    agent: 'integrations',
    at: '2026-11-29T02:14:00+01:00',
    title: t('The Assembly badge terminal hasn’t answered since 2:14', 'Il terminale badge del Montaggio non risponde dalle 2:14'),
    detail: t('The integrations agent took the night’s clockings from the app and tries again every 30 minutes.', 'L’Agente integrazioni ha preso le timbrature di stanotte dall’app e riprova ogni 30 minuti.'),
    short: {
      title: t('The Assembly badge hasn’t answered since 2:14', 'Il badge del Montaggio non risponde dalle 2:14'),
      detail: t('The integrations agent uses the app and tries again every 30 minutes.', 'L’Agente integrazioni usa l’app e riprova ogni 30 minuti.'),
    },
  },
]

/** What the Super agent passes to a person, and when it proposes to automate (artboard A6). The limits the company set. */
type AgentRules = {
  companyId: CompanyId
  /** Overtime above these hours a month goes to a person. */
  overtimeHours: number
  /** Below this confidence, in percent, a job goes to a person. */
  minConfidence: number
  /** After this many equal approvals the Super agent proposes to automate. */
  proposeAfter: number
  proposeOn: boolean
  /** The payroll close starts by itself this many working days before the month ends. */
  closeDaysBefore: number
  closeOn: boolean
  closeSetBy: { personId: string; on: string }
  /** The first time a kind of case comes up, it goes to a person. */
  firstCaseOn: boolean
}

const agentRules: AgentRules[] = [
  { companyId: 'lumen', overtimeHours: 8, minConfidence: 80, proposeAfter: 3, proposeOn: true, closeDaysBefore: 5, closeOn: true, closeSetBy: { personId: 'lumen-chiara-rota', on: '2026-09-04' }, firstCaseOn: true },
]

/**
 * The jobs each agent closed in the 7 and the 30 days up to this morning, tonight's included (the register keeps the
 * lines of the last nights only), and what went to a person in the same days: the control room's period (A2).
 */
type AgentPeriods = { companyId: CompanyId; closed: Record<'week' | 'month', Partial<Record<AgentId, number>>>; passed: Record<'week' | 'month', number> }

const agentPeriods: AgentPeriods[] = [
  {
    companyId: 'lumen',
    closed: {
      week: { documents: 61, attendance: 54, expenses: 27, payroll: 23, compliance: 19, filings: 14, payments: 9, analyst: 7, savings: 6, onboarding: 4 },
      month: { documents: 248, attendance: 231, expenses: 112, payroll: 96, compliance: 74, filings: 58, payments: 38, analyst: 29, savings: 21, onboarding: 11 },
    },
    passed: { week: 14, month: 52 },
  },
]

/**
 * People's own side (scenario 9, artboard A2p): the agents that sell the product, answer the clients, write the content,
 * follow the partners and the labour consultants' practices, on the morning of 29 November. Their jobs and figures, as
 * the operations team sees them in its control room. The clients and partners named are People's (Q2, M3).
 */
type SideJob = {
  id: string
  agent: AgentId
  stage: 'queued' | 'running' | 'review'
  title: Text
  startsAt?: string
  progress?: { done: number; total: number }
  /** How sure the agent is, from 0 to 1 (a job under review). */
  confidence?: number
  /** Why it waits for a person (a job under review). */
  waits?: { label: Text; tone: 'warning' | 'muted' }
}

type PeopleSide = {
  figures: { leads: number; qualified: number; tickets: number; toSpecialist: number; activating: number; commissions: number; partners: number }
  jobs: SideJob[]
  /** What each agent closed today, the week and the month: its count and what the jobs are called. */
  closed: { agent: AgentId; noun: Text; today: number; week: number; month: number }[]
  /** Each agent's work right now, as the room's card says it. */
  agents: { agent: AgentId; now: Text }[]
}

/**
 * What the owner of Officine Lumen decided in November before this morning, newest first (the inbox's Decided tab, A3),
 * and the four kinds of approval the Super agent now closes alone, inside the owner's thresholds (Automated). Their
 * counts are the inbox's (inboxStats in people-data.ts).
 */
type DecidedItem = {
  id: string
  companyId: CompanyId
  kind: 'expense' | 'overtime' | 'incentive' | 'payment'
  title: Text
  workerId?: string
  amount: number
  decision: 'approved' | 'rejected' | 'correction-asked'
  on: string
  preparedBy: AgentId
  confidence: number
}
type Automation = { id: string; companyId: CompanyId; agent: AgentId; title: Text; since: string; closed: number; limit: Text }

const decidedItems: DecidedItem[] = [
  { id: 'dec-lumen-riva-milano', companyId: 'lumen', kind: 'expense', title: t('Expense report · Milan trade fair', 'Nota spese · fiera di Milano'), workerId: 'lumen-marco-riva', amount: 312.4, decision: 'approved', on: '2026-11-27', preparedBy: 'expenses', confidence: 0.93 },
  { id: 'dec-lumen-locatelli-ot', companyId: 'lumen', kind: 'overtime', title: t('Overtime of Thursday 26', 'Straordinario di giovedì 26'), workerId: 'lumen-davide-locatelli', amount: 38.2, decision: 'approved', on: '2026-11-27', preparedBy: 'attendance', confidence: 0.86 },
  { id: 'dec-lumen-rota-brescia', companyId: 'lumen', kind: 'expense', title: t('Expense report · course in Brescia', 'Nota spese · corso a Brescia'), workerId: 'lumen-chiara-rota', amount: 86, decision: 'approved', on: '2026-11-26', preparedBy: 'expenses', confidence: 0.95 },
  { id: 'dec-lumen-training-credit', companyId: 'lumen', kind: 'incentive', title: t('Training credit · forklift course', 'Credito formazione · corso carrellisti'), amount: 1200, decision: 'approved', on: '2026-11-25', preparedBy: 'savings', confidence: 0.9 },
  { id: 'dec-lumen-pozzi-ot', companyId: 'lumen', kind: 'overtime', title: t('Overtime of Monday 23', 'Straordinario di lunedì 23'), workerId: 'lumen-stefano-pozzi', amount: 47.8, decision: 'rejected', on: '2026-11-24', preparedBy: 'attendance', confidence: 0.71 },
  { id: 'dec-lumen-rinaldi-lecco', companyId: 'lumen', kind: 'expense', title: t('Expense report · client in Lecco', 'Nota spese · cliente a Lecco'), workerId: 'lumen-paolo-rinaldi', amount: 64.5, decision: 'correction-asked', on: '2026-11-23', preparedBy: 'expenses', confidence: 0.78 },
  { id: 'dec-lumen-gotti-ot', companyId: 'lumen', kind: 'overtime', title: t('Overtime of Thursday 19', 'Straordinario di giovedì 19'), workerId: 'lumen-marco-gotti', amount: 31.9, decision: 'approved', on: '2026-11-20', preparedBy: 'attendance', confidence: 0.88 },
  { id: 'dec-lumen-riva-hagen', companyId: 'lumen', kind: 'expense', title: t('Expense report · Hagen in Brescia', 'Nota spese · Hagen a Brescia'), workerId: 'lumen-marco-riva', amount: 128, decision: 'approved', on: '2026-11-19', preparedBy: 'expenses', confidence: 0.92 },
  { id: 'dec-lumen-sepa-october', companyId: 'lumen', kind: 'payment', title: t('SEPA file of the collaborators · October', 'File SEPA dei collaboratori · ottobre'), amount: 3540, decision: 'approved', on: '2026-11-16', preparedBy: 'payments', confidence: 0.97 },
  { id: 'dec-lumen-bonomi-ot', companyId: 'lumen', kind: 'overtime', title: t('Overtime of Thursday 12', 'Straordinario di giovedì 12'), workerId: 'lumen-ivan-bonomi', amount: 42.1, decision: 'approved', on: '2026-11-13', preparedBy: 'attendance', confidence: 0.84 },
  { id: 'dec-lumen-valli-monza', companyId: 'lumen', kind: 'expense', title: t('Expense report · supplier in Monza', 'Nota spese · fornitore a Monza'), workerId: 'lumen-sergio-valli', amount: 58.3, decision: 'approved', on: '2026-11-11', preparedBy: 'expenses', confidence: 0.94 },
  { id: 'dec-lumen-pesenti-licence', companyId: 'lumen', kind: 'expense', title: t('Forklift licence fee', 'Quota del patentino carrellista'), workerId: 'lumen-luca-pesenti', amount: 140, decision: 'approved', on: '2026-11-05', preparedBy: 'expenses', confidence: 0.96 },
]

const automations: Automation[] = [
  { id: 'auto-lumen-expenses-small', companyId: 'lumen', agent: 'expenses', title: t('Expense reports under €150 with a receipt, inside the policy', 'Note spese sotto 150 € con scontrino, nella policy'), since: '2026-10-14', closed: 23, limit: t('above €150 or outside the policy it comes back to you', 'sopra 150 € o fuori policy torna a te') },
  { id: 'auto-lumen-overtime-short', companyId: 'lumen', agent: 'attendance', title: t('Overtime up to 30 minutes, approved by the head of department', 'Straordinari fino a 30 minuti, approvati dal responsabile'), since: '2026-10-02', closed: 41, limit: t('above 8 hours a month it comes back to you', 'sopra 8 ore al mese torna a te') },
  { id: 'auto-lumen-clockings', companyId: 'lumen', agent: 'attendance', title: t('Clocking corrections where the badge and the app agree', 'Correzioni di timbratura con badge e app concordi'), since: '2026-09-18', closed: 112, limit: t('if the two disagree it comes back to you', 'se i due non concordano torna a te') },
  { id: 'auto-lumen-mileage', companyId: 'lumen', agent: 'expenses', title: t('Mileage refunds at €0.42 a km on the route from the map', 'Rimborsi chilometrici a 0,42 €/km sul tragitto della mappa'), since: '2026-11-06', closed: 9, limit: t('a longer route comes back to you', 'un tragitto più lungo torna a te') },
]

/**
 * A job an agent could not finish and stopped on (artboard A4-error): the documents agent could not read a medical
 * certificate photographed by the worker; under 80% sure it writes nothing in the record and tells HR.
 */
type FailedJob = {
  id: string
  companyId: CompanyId
  agent: AgentId
  workerId: string
  title: Text
  /** What the document is about and until when it holds. */
  about: Text
  at: string
  stoppedAt: string
  confidence: number
  read: Text
  error: { title: Text; text: Text; short: Text }
  stopped: Text
  file: string
  visit: Text
  /** Who was told: the HR person. */
  toldId: string
}

const failedJobs: FailedJob[] = [
  {
    id: 'job-lumen-pozzi-certificate',
    companyId: 'lumen',
    agent: 'documents',
    workerId: 'lumen-stefano-pozzi',
    title: t('Reading Stefano Pozzi’s medical certificate', 'Lettura del certificato medico di Stefano Pozzi'),
    about: t('Assembly · fitness for the job · valid until 14/1', 'Montaggio · idoneità alla mansione · scade il 14/1'),
    at: '2026-11-29T02:51:00+01:00',
    stoppedAt: '2026-11-29T02:52:00+01:00',
    confidence: 0.31,
    read: t('Recognised the kind of document, not the date nor the signature.', 'Riconosciuto il tipo di documento, non la data né la firma.'),
    error: {
      title: t('The documents agent couldn’t read the certificate', 'L’Agente documenti non è riuscito a leggere il certificato'),
      text: t('The photo Stefano uploaded is blurred: the doctor’s date and signature can’t be read. The record wasn’t touched and the 14/1 deadline stays as it was.', 'La foto caricata da Stefano è sfocata: data e firma del medico non si leggono. L’anagrafica non è stata toccata e la scadenza del 14/1 resta quella di prima.'),
      short: t('The photo is blurred: date and signature can’t be read. The record wasn’t touched.', 'La foto è sfocata: data e firma non si leggono. L’anagrafica non è stata toccata.'),
    },
    stopped: t('Under 80% nothing is written in the record. It told Chiara Rota, HR.', 'Sotto l’80% non si scrive nell’anagrafica. Ha avvisato Chiara Rota, HR.'),
    file: 'certificato-idoneita.jpg · 1,8 MB',
    visit: t('Periodic visit · occupational health', 'Visita periodica · Medicina del lavoro'),
    toldId: 'lumen-chiara-rota',
  },
]

/**
 * Why an agent can be given more autonomy (A5a): what it would do alone from then on, and how the owner decided the
 * same kind of work in the last 30 days.
 */
type AutonomyEvidence = { companyId: CompanyId; agent: AgentId; scope: Text; same: number; total: number; what: Text }

const autonomyEvidence: AutonomyEvidence[] = [
  {
    companyId: 'lumen',
    agent: 'attendance',
    scope: t('from now on it fixes missing clockings under 15 minutes by itself', 'da ora corregge da solo le timbrature mancanti sotto i 15 minuti'),
    same: 41,
    total: 42,
    what: t('clocking corrections', 'correzioni'),
  },
]

/** People's agents' marks, as its operations team reads them (two agents' names would give the same letters). */
const sideMarks: Partial<Record<AgentId, string>> = { sales: 'Ve', support: 'Su', content: 'Ct', partners: 'Pt', studio: 'St', setup: 'Cf', verifier: 'Vf' }

const peopleSide: PeopleSide = {
  figures: { leads: 12, qualified: 5, tickets: 7, toSpecialist: 2, activating: 3, commissions: 1840, partners: 4 },
  jobs: [
    { id: 'side-vallone-quote', agent: 'sales', stage: 'queued', title: t('Quote for Ceramiche Vallone · 26 people', 'Preventivo per Ceramiche Vallone · 26 persone'), startsAt: '9:30' },
    { id: 'side-newsletter', agent: 'content', stage: 'queued', title: t('December newsletter: thirteenth month and year-end adjustment', 'Newsletter di dicembre: tredicesima e conguaglio'), startsAt: '11:00' },
    { id: 'side-demo-follow-up', agent: 'sales', stage: 'queued', title: t('Follow-up of the 3 demos of Friday', 'Richiamo delle 3 demo di venerdì'), startsAt: '11:30' },
    { id: 'side-help-thirteenth', agent: 'support', stage: 'queued', title: t('Help centre article on the thirteenth month', 'Articolo dell’help center sulla tredicesima'), startsAt: '12:00' },
    { id: 'side-bassi-import', agent: 'setup', stage: 'queued', title: t('Forno Bassi: import of the 8 people', 'Forno Bassi: importazione delle 8 persone'), startsAt: '14:00' },
    { id: 'side-partner-statements', agent: 'partners', stage: 'queued', title: t('November statements for the partners', 'Prospetti di novembre per i partner'), startsAt: '15:00' },
    { id: 'side-changelog', agent: 'content', stage: 'queued', title: t('What’s new in December', 'Novità di dicembre'), startsAt: '16:00' },
    { id: 'side-studio-reminders', agent: 'studio', stage: 'queued', title: t('Reminders to the 6 clients missing their attendance', 'Solleciti ai 6 clienti senza presenze'), startsAt: '17:00' },
    { id: 'side-ticket-2184', agent: 'support', stage: 'running', title: t('Ticket #2184 · “Davide’s payslip doesn’t add up”', 'Ticket #2184 · «Il cedolino di Davide non torna»'), progress: { done: 82, total: 100 } },
    { id: 'side-bassi-advisor', agent: 'partners', stage: 'running', title: t('Matching a labour consultant to Forno Bassi', 'Abbinamento del consulente per Forno Bassi') },
    { id: 'side-studio-december', agent: 'studio', stage: 'running', title: t('December work for the practice’s 31 clients', 'Lavoro di dicembre per 31 clienti dello studio'), progress: { done: 14, total: 31 } },
    { id: 'side-sala-activation', agent: 'setup', stage: 'running', title: t('Carpenteria Sala: second company to activate', 'Carpenteria Sala: seconda azienda da attivare') },
    { id: 'side-commissions', agent: 'partners', stage: 'review', title: t('November commissions · 4 partners', 'Commissioni di novembre · 4 partner'), confidence: 0.95, waits: { label: t('Payment · in the inbox', 'Pagamento · in casella'), tone: 'muted' } },
    { id: 'side-discount', agent: 'sales', stage: 'review', title: t('15% discount asked by a lead', 'Sconto del 15% chiesto da un contatto'), confidence: 0.61, waits: { label: t('Not sure · in the inbox', 'Poco sicuro · in casella'), tone: 'warning' } },
  ],
  closed: [
    { agent: 'sales', noun: t('demos booked', 'demo prenotate'), today: 3, week: 14, month: 52 },
    { agent: 'support', noun: t('answers in the help centre', 'risposte nell’help center'), today: 9, week: 61, month: 248 },
    { agent: 'studio', noun: t('practice jobs closed', 'lavori di studio chiusi'), today: 8, week: 37, month: 151 },
    { agent: 'content', noun: t('articles updated', 'articoli aggiornati'), today: 4, week: 12, month: 41 },
    { agent: 'partners', noun: t('referrals followed', 'segnalazioni seguite'), today: 3, week: 11, month: 38 },
    { agent: 'setup', noun: t('activation steps', 'passi di attivazione'), today: 2, week: 9, month: 33 },
  ],
  agents: [
    { agent: 'sales', now: t('2 running', '2 in corso') },
    { agent: 'support', now: t('7 tickets', '7 ticket') },
    { agent: 'content', now: t('1 queued', '1 in coda') },
    { agent: 'partners', now: t('1 running', '1 in corso') },
    { agent: 'studio', now: t('14/31', '14/31') },
    { agent: 'verifier', now: t('2 to review', '2 da vedere') },
  ],
}

export { agentExceptions, agentJobs, agentPeriods, agentRules, automations, autonomyEvidence, decidedItems, failedJobs, peopleSide, sideMarks }
export type { AgentPeriods, Automation, AutonomyEvidence, DecidedItem, FailedJob, PeopleSide, SideJob }
export type { AgentRules }
export type { AgentException, AgentJob }
