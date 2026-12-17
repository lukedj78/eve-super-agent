import type { CompanyId } from './people-data'

type Text = { en: string; it: string }
const t = (en: string, it: string): Text => ({ en, it })

/** Who can open a document: HR, the owner, the labour consultant, the head of the department, the person it is about. */
type DocumentViewer = 'hr' | 'owner' | 'consultant' | 'manager' | 'person'
const documentViewers: DocumentViewer[] = ['hr', 'owner', 'consultant', 'manager', 'person']

type DocumentKindId = 'contracts' | 'payslips' | 'cu' | 'fitness' | 'courses' | 'notices'

/**
 * A kind of document and who sees it: `true` the whole document, a Text a part of it ("Only the totals"), absent
 * nothing. Every document of the kind takes this visibility; HR decides it, the documents agent applies it.
 */
type DocumentKind = {
  id: DocumentKindId
  name: Text
  /** The short name in a table's cell: "Contracts", "Payslips". */
  short: Text
  see: Partial<Record<DocumentViewer, true | Text>>
  keep: Text
  /** Who sees it, said in a line: "HR · owner · consultant · the person". */
  seenBy: Text
}

const documentKinds: DocumentKind[] = [
  { id: 'contracts', name: t('Contracts and agreements', 'Contratti e accordi'), short: t('Contracts', 'Contratti'), see: { hr: true, owner: true, consultant: true, person: true }, keep: t('10 years from the end of the employment', '10 anni dalla fine del rapporto'), seenBy: t('HR · owner · consultant · the person', 'HR · titolare · consulente · la persona') },
  { id: 'payslips', name: t('Payslips', 'Cedolini'), short: t('Payslips', 'Cedolini'), see: { hr: true, owner: t('Only the totals', 'Solo i totali'), consultant: true, person: true }, keep: t('10 years', '10 anni'), seenBy: t('HR · consultant · the person (owner: totals)', 'HR · consulente · la persona (titolare: totali)') },
  { id: 'cu', name: t('CU', 'CU'), short: t('CU', 'CU'), see: { hr: true, consultant: true, person: true }, keep: t('10 years', '10 anni'), seenBy: t('HR · consultant · the person', 'HR · consulente · la persona') },
  { id: 'fitness', name: t('Visits and fitness', 'Visite e idoneità'), short: t('Visits', 'Visite'), see: { hr: t('Only the outcome', 'Solo l’esito'), manager: t('Only outcome and expiry', 'Solo esito e scadenza'), person: true }, keep: t('10 years · the health record stays with the doctor', '10 anni · la cartella sanitaria resta al medico'), seenBy: t('HR and head only the outcome · the person', 'HR e responsabile solo l’esito · la persona') },
  { id: 'courses', name: t('Courses and certificates', 'Corsi e attestati'), short: t('Courses', 'Corsi'), see: { hr: true, owner: true, manager: true, person: true }, keep: t('10 years', '10 anni'), seenBy: t('HR · owner · head · the person', 'HR · titolare · responsabile · la persona') },
  { id: 'notices', name: t('Notices and signatures', 'Informative e firme'), short: t('Notices', 'Informative'), see: { hr: true, owner: true, person: true }, keep: t('10 years', '10 anni'), seenBy: t('HR · owner · the person', 'HR · titolare · la persona') },
]

/** How many documents of each kind a company keeps, and how many each month's folder holds ("earlier": the years before). */
type DocumentArchive = {
  companyId: CompanyId
  byKind: Record<DocumentKindId, number>
  byMonth: { month: string | 'earlier'; count: number }[]
  /** Documents of any month whose validity ends in the next 30 days (a licence, a resignation's last day). */
  expiring: number
}

const documentArchives: DocumentArchive[] = [
  {
    companyId: 'lumen',
    byKind: { contracts: 44, payslips: 462, cu: 42, fitness: 57, courses: 96, notices: 168 },
    byMonth: [
      { month: '2026-11', count: 97 },
      { month: '2026-10', count: 64 },
      { month: '2026-09', count: 58 },
      { month: '2026-08', count: 49 },
      { month: '2026-07', count: 61 },
      { month: 'earlier', count: 540 },
    ],
    expiring: 2,
  },
]

type CompanyDocumentStatus = 'to-confirm' | 'signed' | 'valid' | 'fit' | 'resigned' | 'signing' | 'stored'

/**
 * A document the documents agent filed: its kind, whom it is about (one person, everyone, nobody yet), its day and
 * where it stands. `until` is a validity's last year or a last day; `signed` how many of the people signed.
 */
type CompanyDocument = {
  id: string
  companyId: CompanyId
  title: Text
  kind: DocumentKindId
  /** A person's id, `everyone` for the whole company, or nobody yet: the agent couldn't tell whose it is. */
  about?: string | 'everyone'
  day: string
  status: CompanyDocumentStatus
  until?: string
  signed?: number
}

const companyDocuments: CompanyDocument[] = [
  { id: 'cdoc-lumen-ppe', companyId: 'lumen', title: t('PPE handover record', 'Verbale di consegna DPI'), kind: 'notices', day: '2026-11-29', status: 'to-confirm' },
  { id: 'cdoc-lumen-part-time', companyId: 'lumen', title: t('75% part-time agreement', 'Accordo di part-time 75%'), kind: 'contracts', about: 'lumen-paola-vitali', day: '2026-11-28', status: 'signed' },
  { id: 'cdoc-lumen-first-aid', companyId: 'lumen', title: t('First aid certificate', 'Attestato di primo soccorso'), kind: 'courses', about: 'lumen-elisa-brembilla', day: '2026-11-28', status: 'valid', until: '2029' },
  { id: 'cdoc-lumen-high-risk', companyId: 'lumen', title: t('High-risk training certificate', 'Attestato formazione rischio alto'), kind: 'courses', about: 'lumen-sara-colombo', day: '2026-11-28', status: 'valid' },
  { id: 'cdoc-lumen-fitness', companyId: 'lumen', title: t('Fitness for the job', 'Giudizio di idoneità'), kind: 'fitness', about: 'lumen-sara-colombo', day: '2026-11-27', status: 'fit' },
  { id: 'cdoc-lumen-hire', companyId: 'lumen', title: t('Employment contract', 'Contratto di assunzione'), kind: 'contracts', about: 'lumen-sara-colombo', day: '2026-11-24', status: 'signed' },
  { id: 'cdoc-lumen-resignation', companyId: 'lumen', title: t('Resignation letter', 'Lettera di dimissioni'), kind: 'contracts', about: 'lumen-giorgio-mazzoleni', day: '2026-11-20', status: 'resigned', until: '2026-11-30' },
  { id: 'cdoc-lumen-agents-notice', companyId: 'lumen', title: t('Notice on the agents · version 3', 'Informativa sugli agenti · versione 3'), kind: 'notices', about: 'everyone', day: '2026-11-20', status: 'signing' },
  { id: 'cdoc-lumen-payslips-10', companyId: 'lumen', title: t('October 2026 payslips', 'Cedolini di ottobre 2026'), kind: 'payslips', about: 'everyone', day: '2026-11-12', status: 'stored' },
]

/** Who a notice goes to: everyone, one department, or the people named. */
type NoticeAudience = { kind: 'everyone' } | { kind: 'department'; departmentId: string } | { kind: 'people'; workerIds: string[] }

/** What a notice asks of who reads it: a signature (a documented handover), a read receipt, or nothing. */
type NoticeConfirm = 'signature' | 'read' | 'none'

/**
 * A notice on the board: whom it goes to, what it asks, who published it and when (or when it goes out), and who
 * hasn't read it yet (`opened`: opened but not signed). `opens` counts the reads of a notice that asks nothing.
 */
type BoardNotice = {
  id: string
  companyId: CompanyId
  title: Text
  /** What the line under the title adds: the version, the hours and the place. */
  note?: Text
  audience: NoticeAudience
  confirm: NoticeConfirm
  /** A notice that only informs: "Notice only". */
  noticeOnly?: boolean
  by: string
  at: string
  /** Scheduled: it goes out at `at`. */
  scheduled?: boolean
  /** By when it must be confirmed. */
  due?: string
  unread?: { workerId: string; opened?: boolean }[]
  opens?: number
  /** The reminders the documents agent sends to who hasn't confirmed: the last one sent and the next. */
  reminders?: { sent: string; next: string }
  /** The document it is kept as, once confirmed: the notice on the agents is a signed delivery. */
  documentId?: string
}

const boardNotices: BoardNotice[] = [
  {
    id: 'notice-lumen-agents',
    companyId: 'lumen',
    title: t('New notice: how the agents work', 'Nuova informativa: come lavorano gli agenti'),
    note: t('Version 3', 'Versione 3'),
    audience: { kind: 'everyone' },
    confirm: 'signature',
    by: 'lumen-chiara-rota',
    at: '2026-11-20T09:00:00+01:00',
    due: '2026-11-30',
    unread: [{ workerId: 'lumen-giorgio-mazzoleni' }, { workerId: 'lumen-ilaria-previtali' }, { workerId: 'lumen-ivan-bonomi', opened: true }, { workerId: 'lumen-marco-riva' }],
    reminders: { sent: '2026-11-27T08:30:00+01:00', next: '2026-11-30T08:30:00+01:00' },
    documentId: 'cdoc-lumen-agents-notice',
  },
  {
    id: 'notice-lumen-shift-b',
    companyId: 'lumen',
    title: t('14–22 shift for team B from Monday 30/11', 'Turno 14–22 per la squadra B da lunedì 30/11'),
    audience: { kind: 'department', departmentId: 'machining' },
    confirm: 'read',
    by: 'lumen-chiara-rota',
    at: '2026-11-28T10:00:00+01:00',
    unread: [{ workerId: 'lumen-luca-pesenti' }, { workerId: 'lumen-matteo-gritti' }],
  },
  {
    id: 'notice-lumen-visits',
    companyId: 'lumen',
    title: t('Health surveillance visits on Wednesday 2/12', 'Visite di sorveglianza di mercoledì 2/12'),
    note: t('with times and place', 'con orari e sede'),
    audience: { kind: 'people', workerIds: ['lumen-sergio-valli', 'lumen-fabio-cortesi', 'lumen-elisa-brembilla', 'lumen-marco-gotti', 'lumen-stefano-pozzi', 'lumen-davide-locatelli'] },
    confirm: 'read',
    by: 'lumen-chiara-rota',
    at: '2026-11-26T11:00:00+01:00',
    unread: [],
  },
  {
    id: 'notice-lumen-holidays',
    companyId: 'lumen',
    title: t('Closed for the holidays from 24/12 to 6/1', 'Chiusura per le feste dal 24/12 al 6/1'),
    audience: { kind: 'everyone' },
    confirm: 'none',
    noticeOnly: true,
    by: 'lumen-andrea-ferri',
    at: '2026-11-23T08:00:00+01:00',
    opens: 35,
  },
  {
    id: 'notice-lumen-welcome',
    companyId: 'lumen',
    title: t('Welcome Sara Colombo', 'Benvenuta Sara Colombo'),
    audience: { kind: 'everyone' },
    confirm: 'none',
    by: 'lumen-chiara-rota',
    at: '2026-12-01T08:00:00+01:00',
    scheduled: true,
  },
]

/** How many notices each board has archived. */
const archivedNotices: Partial<Record<CompanyId, number>> = { lumen: 12 }

const documentArchiveOf = (companyId: CompanyId) => documentArchives.find((one) => one.companyId === companyId)

export { archivedNotices, boardNotices, companyDocuments, documentArchiveOf, documentKinds, documentViewers }
export type { BoardNotice, CompanyDocument, CompanyDocumentStatus, DocumentArchive, DocumentKind, DocumentKindId, DocumentViewer, NoticeAudience, NoticeConfirm }
