import type { AgentId, CompanyId, ContractKind, Text } from './people-data'

const t = (en: string, it: string): Text => ({ en, it })

/** A project before it starts (an offer sent) or after it ends (closed), for the portfolio's other tabs. */
type ProjectArchiveRow = {
  id: string
  companyId: CompanyId
  stage: 'offer' | 'closed'
  name: string
  client: string
  contract: ContractKind
  value: number
  marginPlanned: number
  /** A closed project's final margin. */
  marginFinal?: number
  /** When an offer expires, or when a project closed. */
  date: string
}

const archiveRow = (stage: ProjectArchiveRow['stage'], id: string, name: string, client: string, contract: ContractKind, value: number, marginPlanned: number, date: string, marginFinal?: number): ProjectArchiveRow => ({
  id,
  companyId: 'faro',
  stage,
  name,
  client,
  contract,
  value,
  marginPlanned,
  marginFinal,
  date,
})

const projectArchive: ProjectArchiveRow[] = [
  archiveRow('offer', 'OF-2611', 'Configuratore ordini Vetreria Lario', 'Vetreria Lario S.r.l.', 'fixed-price', 78000, 0.36, '2026-12-18'),
  archiveRow('offer', 'OF-2609', 'Area riservata Cantine Brianza', 'Cantine Brianza S.r.l.', 'milestones', 54000, 0.24, '2026-12-11'),
  archiveRow('offer', 'OF-2605', 'Assistenza sito Ottica Sormani', 'Ottica Sormani S.n.c.', 'subscription', 1200, 0.3, '2026-12-31'),
  archiveRow('closed', 'SF-024', 'Sito istituzionale Fondazione Adda', 'Fondazione Adda', 'fixed-price', 31000, 0.2, '2026-10-30', 0.22),
  archiveRow('closed', 'SF-023', 'App prenotazioni Palestra Lario', 'Lario Fitness S.r.l.', 'fixed-price', 42000, 0.22, '2026-09-25', 0.17),
  archiveRow('closed', 'SF-021', 'Gestionale ordini Pastificio Sala', 'Pastificio Sala S.r.l.', 'milestones', 68000, 0.25, '2026-07-31', 0.27),
  archiveRow('closed', 'SF-020', 'Catalogo digitale Mobili Cantù', 'Mobili Cantù S.p.A.', 'fixed-price', 36500, 0.18, '2026-06-30', 0.11),
  archiveRow('closed', 'SF-018', 'Portale fornitori Acciaierie Valsesia', 'Acciaierie Valsesia S.p.A.', 'time-and-materials', 88000, 0.28, '2026-05-29', 0.3),
  archiveRow('closed', 'SF-017', 'Restyling del marchio Birrificio Orobie', 'Birrificio Orobie S.r.l.', 'fixed-price', 18000, 0.2, '2026-04-30', 0.24),
  archiveRow('closed', 'SF-016', 'App ispezioni Cantieri Ticino', 'Cantieri Ticino S.r.l.', 'fixed-price', 57000, 0.21, '2026-03-31', 0.16),
  archiveRow('closed', 'SF-015', 'Intranet Studio Notarile Riva', 'Studio Notarile Riva', 'time-and-materials', 24000, 0.25, '2026-02-27', 0.26),
  archiveRow('closed', 'SF-014', 'Sito e-commerce Caseificio Valtellina', 'Caseificio Valtellina Soc. Coop.', 'fixed-price', 29500, 0.19, '2026-01-30', 0.14),
  archiveRow('closed', 'SF-013', 'Configuratore cucine Arredo Lambro', 'Arredo Lambro S.r.l.', 'milestones', 74000, 0.24, '2025-12-19', 0.25),
  archiveRow('closed', 'SF-012', 'Dashboard energia Comune di Erba', 'Comune di Erba', 'fixed-price', 39000, 0.17, '2025-11-28', 0.15),
  archiveRow('closed', 'SF-011', 'App ordini Ferramenta Colombo', 'Ferramenta Colombo S.n.c.', 'fixed-price', 26000, 0.2, '2025-10-31', 0.21),
  archiveRow('closed', 'SF-010', 'Portale clienti Assicura Brera', 'Assicura Brera S.r.l.', 'time-and-materials', 61000, 0.27, '2025-09-30', 0.29),
  archiveRow('closed', 'SF-009', 'Manuale del marchio Tessitura Seveso', 'Tessitura Seveso S.p.A.', 'fixed-price', 15000, 0.22, '2025-07-31', 0.19),
]

/** The new project the projects agent drafts (C2): from the three closest projects already done, the budget by role. */
type ProjectDraft = {
  companyId: CompanyId
  name: string
  client: string
  /** The client is already in the register, with its price list. */
  clientNote: Text
  contract: ContractKind
  value: number
  start: string
  end: string
  managerId: string
  /** The project template the agent made from similar projects: its name and where it comes from. */
  template: { name: Text; from: string[] }
  budget: { role: Text; hours: number; standardCost: number }[]
  otherCosts: { label: Text; amount: number }[]
  /** The agent's estimate: how many similar projects it read, what it changed, the main risk, how sure it is. */
  estimate: { similar: number; why: Text; risk: Text; confidence: number }
}

const projectDrafts: ProjectDraft[] = [
  {
    companyId: 'faro',
    name: 'Configuratore ordini Vetreria Lario',
    client: 'Vetreria Lario S.r.l.',
    clientNote: t('Client already in the register · price list «Industry 2026»', 'Cliente già in anagrafica · listino «Industria 2026»'),
    contract: 'fixed-price',
    value: 78000,
    start: '2027-01-11',
    end: '2027-04-30',
    managerId: 'faro-marco-ponti',
    template: { name: t('B2B configurator · 5 phases', 'Configuratore B2B · 5 fasi'), from: ['SF-026', 'SF-034'] },
    budget: [
      { role: t('Project manager', 'Responsabile di progetto'), hours: 120, standardCost: 48 },
      { role: t('Senior development', 'Sviluppo senior'), hours: 420, standardCost: 42 },
      { role: t('Development', 'Sviluppo'), hours: 380, standardCost: 34 },
      { role: t('Design', 'Design'), hours: 160, standardCost: 38 },
      { role: t('Testing', 'Test e collaudo'), hours: 90, standardCost: 31 },
    ],
    otherCosts: [
      { label: t('Hosting and licences', 'Hosting e licenze'), amount: 2800 },
      { label: t('Travel', 'Trasferte'), amount: 1800 },
    ],
    estimate: {
      similar: 3,
      why: t('From the 3 closest projects: 8% more design hours than their average, because the client wants the configurator in 3 languages.', 'Dalle 3 commesse più simili: +8% di ore sul design rispetto alla media, perché il cliente vuole il configuratore in 3 lingue.'),
      risk: t('Main risk: the link to the client’s management software.', 'Rischio principale: integrazione con il gestionale del cliente.'),
      confidence: 0.81,
    },
  },
]

/** The weeks ahead of a project (C3): each person's planned load on all the projects, the closure, the agent's proposal and what losing a person would cost. */
type ProjectPlan = {
  projectId: string
  /** The Mondays of the weeks shown. */
  weeks: string[]
  /** The weeks the company is closed (Christmas). */
  closed: string[]
  /** Each person's load in a week, as a share of their hours: 1.1 is 110%. A closed week has none. */
  load: Record<string, (number | null)[]>
  proposal: { id: string; from: string; to: string; week: string; task: Text; hours: number; fromAfter: number; toAfter: number; confidence: number }
  /** If a person were away for some weeks: what moves, and the margin before and after. */
  absence: { workerId: string; weeks: number; effects: { label: Text; change: Text; tone: 'warning' | 'danger' }[]; margin: [number, number] }
}

const projectPlans: ProjectPlan[] = [
  {
    projectId: 'SF-031',
    weeks: ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04'],
    closed: ['2026-12-28'],
    load: {
      'faro-luca-bernasconi': [1, 1.1, 1.05, 0.6, null, 0.8],
      'faro-tommaso-bassi': [0.9, 0.95, 0.9, 0.5, null, 0.9],
      'faro-davide-colombo': [0.4, 0.5, 0.5, 0.3, null, 0.6],
      'faro-marco-ponti': [0.7, 0.7, 0.75, 0.4, null, 0.7],
      'faro-pietro-sala': [1, 1, 1, 1, null, 1],
    },
    proposal: {
      id: 'plan-sf031-doc',
      from: 'faro-luca-bernasconi',
      to: 'faro-davide-colombo',
      week: '2026-12-07',
      task: t('the acceptance test documentation', 'la documentazione del collaudo'),
      hours: 40,
      fromAfter: 0.75,
      toAfter: 0.9,
      confidence: 0.84,
    },
    absence: {
      workerId: 'faro-luca-bernasconi',
      weeks: 3,
      effects: [
        { label: t('Acceptance test', 'Collaudo'), change: t('from 18/12 to 13/1', 'dal 18/12 al 13/1'), tone: 'warning' },
        { label: t('Go-live', 'Avvio in produzione'), change: t('+9 days', '+9 giorni'), tone: 'warning' },
      ],
      margin: [0.09, 0.06],
    },
  },
]

/** Where an hour the agent proposes comes from (C4): only the sources the Labour Inspectorate's authorisation allows. */
type HourSource = { kind: 'commit' | 'ticket' | 'calendar' | 'clock' | 'call'; hours?: number; ref?: string }

/** A person's week, day by day (C4): each row a project (or internal work), what was done, the hours and their sources. */
type WeekHours = {
  workerId: string
  /** The Monday of the week. */
  week: string
  /** The presence the clock-ins registered: the hours on projects never pass it. */
  presence: number
  /** When the agent proposes the day's hours. */
  proposedAt: string
  /** The authorisation that lists the sources the agent may read. */
  authorisation: { by: Text; on: string }
  approverId: string
  confidence: number
  /** `projectId` undefined: internal work. */
  rows: { date: string; projectId?: string; activity: Text; hours: number; sources: HourSource[] }[]
}

const weekHours: WeekHours[] = [
  {
    workerId: 'faro-tommaso-bassi',
    week: '2026-11-23',
    presence: 40,
    proposedAt: '18:00',
    authorisation: { by: t('the Labour Inspectorate of Milan', 'l’Ispettorato del lavoro di Milano'), on: '2026-03-12' },
    approverId: 'faro-marco-ponti',
    confidence: 0.93,
    // The projects' hours are people-data.ts's entries for the week (SF-031 9.5 h, SF-034 6.5 h, SF-035 6 h); the rest is internal.
    rows: [
      { date: '2026-11-23', projectId: 'SF-031', activity: t('Acceptance test software', 'Software di collaudo'), hours: 4, sources: [{ kind: 'clock', ref: '8:58–18:04' }, { kind: 'ticket', ref: 'BIA-212' }] },
      { date: '2026-11-23', projectId: 'SF-034', activity: t('Viewer prototype', 'Prototipo visualizzatore'), hours: 4, sources: [{ kind: 'commit', hours: 3 }, { kind: 'calendar', hours: 1, ref: 'Revisione con Chiara Fontana' }] },
      { date: '2026-11-24', projectId: 'SF-031', activity: t('Acceptance test software', 'Software di collaudo'), hours: 5.5, sources: [{ kind: 'commit', hours: 4 }, { kind: 'call', hours: 1.5, ref: 'Bianchi Impianti' }] },
      { date: '2026-11-24', projectId: 'SF-035', activity: t('Gateway firmware', 'Firmware del gateway'), hours: 1, sources: [{ kind: 'commit', hours: 1 }] },
      { date: '2026-11-24', activity: t('Team meeting', 'Riunione di reparto'), hours: 1.5, sources: [{ kind: 'calendar', ref: 'Riunione sviluppo' }] },
      { date: '2026-11-25', projectId: 'SF-035', activity: t('Gateway firmware', 'Firmware del gateway'), hours: 5, sources: [{ kind: 'commit', hours: 4 }, { kind: 'ticket', hours: 1, ref: 'IOT-41' }] },
      { date: '2026-11-25', activity: t('Code review', 'Revisione del codice'), hours: 3, sources: [{ kind: 'calendar', ref: 'Revisioni della settimana' }] },
      { date: '2026-11-26', projectId: 'SF-034', activity: t('Viewer prototype', 'Prototipo visualizzatore'), hours: 2.5, sources: [{ kind: 'commit', hours: 2.5 }] },
      { date: '2026-11-26', activity: t('Interviews for the new developer', 'Colloqui per il nuovo sviluppatore'), hours: 5.5, sources: [{ kind: 'calendar', ref: 'Colloqui' }] },
      { date: '2026-11-27', activity: t('Training', 'Formazione'), hours: 8, sources: [{ kind: 'calendar', ref: 'Corso TypeScript avanzato' }] },
    ],
  },
]

/** The margin month by month (C5): as estimated each month-end, the agent's forecast ahead with its range, and the Super agent's two ways out. */
type ProjectForecast = {
  projectId: string
  months: { month: string; margin?: number; forecast?: number; range?: [number, number] }[]
  /** The range around the estimate at completion, in euros and as a margin, and how sure the agent is. */
  spread: number
  range: [number, number]
  confidence: number
  /** Schedule performance: the work done against the work planned by now. */
  spi: number
  /** Why the margin fell, as the projects agent read it. */
  cause: { workerId: string; task: Text; hours: number; planned: number }
  options: { id: string; title: Text; detail: Text; margin: number; chosenBy?: string }[]
}

const projectForecasts: ProjectForecast[] = [
  {
    projectId: 'SF-031',
    months: [
      { month: '2026-07', margin: 0.21 },
      { month: '2026-08', margin: 0.2 },
      { month: '2026-09', margin: 0.17 },
      { month: '2026-10', margin: 0.12 },
      { month: '2026-11', margin: 0.09, forecast: 0.09, range: [0.09, 0.09] },
      { month: '2026-12', forecast: 0.08, range: [0.05, 0.11] },
      { month: '2027-01', forecast: 0.07, range: [0.03, 0.12] },
    ],
    spread: 6200,
    range: [0.06, 0.12],
    confidence: 0.8,
    spi: 0.92,
    cause: { workerId: 'faro-luca-bernasconi', task: t('line 2’s acceptance test', 'il collaudo della linea 2'), hours: 140, planned: 60 },
    options: [
      {
        id: 'sf031-move',
        title: t('Move the work to Davide Colombo', 'Sposta il lavoro su Davide Colombo'),
        detail: t('The acceptance test documentation (40 h) goes to a junior: cost −€2,900, delivery unchanged.', 'La documentazione del collaudo (40 h) passa a un junior: costo −2.900 €, consegna invariata.'),
        margin: 0.1,
      },
      {
        id: 'sf031-renegotiate',
        title: t('Renegotiate milestone 3', 'Rinegozia la milestone 3'),
        detail: t('The longer acceptance test as a change: +€12,000 from the client, already provided for by article 9 of the contract.', 'Collaudo esteso come variante: +12.000 € dal cliente, già previsto dal contratto all’art. 9.'),
        margin: 0.15,
      },
    ],
  },
]

/** A progress invoice (C6): the number and date of each milestone's invoice, when it is due, and the pro forma waiting. */
type ProjectBilling = {
  projectId: string
  invoices: { milestone: number; number?: string; issuedOn?: string; dueOn?: string }[]
  /** The next invoice, prepared by the invoicing agent: still a pro forma until Elena issues it. */
  proForma: {
    milestone: number
    vatRate: number
    paymentDays: number
    basis: Text
    signedOn: string
    issueBy: string
    sources: string[]
    preparedBy: AgentId
    confidence: number
    issuerId: string
    number: string
  }
}

const projectBilling: ProjectBilling[] = [
  {
    projectId: 'SF-031',
    invoices: [
      { milestone: 0, number: 'FT 062', issuedOn: '2026-07-03' },
      { milestone: 1, number: 'FT 104', issuedOn: '2026-10-31', dueOn: '2026-12-30' },
      { milestone: 2 },
      { milestone: 3 },
    ],
    proForma: {
      milestone: 2,
      vatRate: 0.22,
      paymentDays: 60,
      basis: t('Acceptance report signed on 28/11', 'Verbale di collaudo firmato il 28/11'),
      signedOn: '2026-11-28',
      issueBy: '2026-12-10',
      sources: ['verbale-collaudo.pdf', 'contratto art. 6'],
      preparedBy: 'projects',
      confidence: 0.97,
      issuerId: 'faro-elena-rota',
      number: 'FT 2026/118',
    },
  },
]

/** A grant's report (C7): the period, the ceiling, whose timesheets are signed, who attests, the reviewer's access. */
type GrantReport = {
  projectId: string
  title: Text
  from: string
  to: string
  ceiling: number
  /** The role each person's hours are costed at (the project's budget lines). */
  roles: Record<string, number>
  signed: string[]
  attestation: { signerId: string; signed: boolean }
  dossier: { payslips: number; supplierInvoices: number; format: Text; keepUntil: string }
  reviewer: { name: string; detail: Text; lastAccess: string }
  confidence: number
}

const grantReports: GrantReport[] = [
  {
    projectId: 'SF-035',
    title: t('PNRR grant report', 'Rendiconto del bando PNRR'),
    from: '2026-09-01',
    to: '2026-11-30',
    ceiling: 60000,
    roles: { 'faro-luca-bernasconi': 0, 'faro-tommaso-bassi': 1, 'faro-federico-zanetti': 0 },
    signed: ['faro-tommaso-bassi', 'faro-federico-zanetti'],
    attestation: { signerId: 'faro-giulia-negri', signed: false },
    dossier: { payslips: 6, supplierInvoices: 4, format: t('the body’s template, PDF and XML', 'modello dell’ente, PDF e XML'), keepUntil: '2031-12-31' },
    reviewer: { name: 'Carlo Pini', detail: t('external reviewer · read only', 'revisore esterno · sola lettura'), lastAccess: '2026-11-26T10:14:00+01:00' },
    confidence: 0.94,
  },
]

export { grantReports, projectArchive, projectBilling, projectDrafts, projectForecasts, projectPlans, weekHours }
export type { GrantReport, HourSource, ProjectArchiveRow, ProjectBilling, ProjectDraft, ProjectForecast, ProjectPlan, WeekHours }
