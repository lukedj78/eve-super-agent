type CompanyId = 'lumen' | 'faro' | 'sette-archi' | 'altea'
type Text = { en: string; it: string }
/** The months with payslips, oldest first. */
const payMonths = ['2026-09', '2026-10', '2026-11'] as const
type PayMonth = (typeof payMonths)[number]
/** The demo's "now": Sunday 29 November 2026, early morning, after the agents' night. */
const demoNow = '2026-11-29T07:00:00+01:00'
const today = '2026-11-29'
const firstDay = '2026-09-01'
const lastDay = '2026-11-30'

const cents = (value: number) => Math.round(value * 100) / 100

/** FNV-1a: a stable number from a string, for seeds. */
function hash(text: string) {
  let h = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    h ^= text.charCodeAt(index)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** A seeded generator (mulberry32): numbers in [0, 1), the same for the same seed. */
function random(seed: string) {
  let state = hash(seed)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(items: readonly T[], value: number): T => items[Math.floor(value * items.length) % items.length]!
const pad = (value: number, size = 2) => String(value).padStart(size, '0')

/** An ISO date moved by some days. */
function addDays(date: string, days: number) {
  const day = new Date(`${date}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}
/** 0 Sunday … 6 Saturday. */
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay()
/** Every date from one to the other, both included. */
function datesBetween(from: string, to: string) {
  const out: string[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) out.push(day)
  return out
}
/** The ISO week number, for the shift rotation. */
function isoWeek(date: string) {
  const day = new Date(`${date}T12:00:00Z`)
  const thursday = new Date(day)
  thursday.setUTCDate(day.getUTCDate() + 3 - ((day.getUTCDay() + 6) % 7))
  const firstThursday = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4))
  return 1 + Math.round(((thursday.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7)
}
/** Public holidays inside the dataset's months (1 November falls on a Sunday in 2026). */
const holidays = ['2026-11-01']
const monthOf = (date: string) => date.slice(0, 7)
const lastOfMonth = (month: string) => addDays(`${month === '2026-12' ? '2027-01' : `${month.slice(0, 5)}${pad(Number(month.slice(5)) + 1)}`}-01`, -1)
const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
const toTime = (minutes: number) => `${pad(Math.floor((((minutes % 1440) + 1440) % 1440) / 60))}:${pad((((minutes % 1440) + 1440) % 1440) % 60)}`

// --- Identifiers in the right format ----------------------------------------------------------

const ODD = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23]
/** The check letter of a tax code or of an IBAN's CIN: odd positions from one table, even ones by value. */
function checkLetter(text: string) {
  let total = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!
    const value = /\d/.test(char) ? Number(char) : char.charCodeAt(0) - 65
    total += index % 2 === 0 ? ODD[value]! : value
  }
  return String.fromCharCode(65 + (total % 26))
}

const plain = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
function codePart(name: string, first: boolean) {
  const letters = [...plain(name)]
  const consonants = letters.filter((letter) => !'AEIOU'.includes(letter))
  const vowels = letters.filter((letter) => 'AEIOU'.includes(letter))
  if (first && consonants.length >= 4) return `${consonants[0]}${consonants[2]}${consonants[3]}`
  return `${consonants.join('')}${vowels.join('')}XXX`.slice(0, 3)
}
/** An Italian tax code (codice fiscale) with its check letter. `place` is the comune's cadastral code. */
function taxCode(first: string, last: string, birth: string, gender: 'F' | 'M', place: string) {
  const day = Number(birth.slice(8, 10)) + (gender === 'F' ? 40 : 0)
  const body = `${codePart(last, false)}${codePart(first, true)}${birth.slice(2, 4)}${'ABCDEHLMPRST'[Number(birth.slice(5, 7)) - 1]}${pad(day)}${place}`
  return `${body}${checkLetter(body)}`
}
/** A VAT number (partita IVA): 7 digits, the office's 3, and the check digit. */
function vatNumber(seed: string, office: string) {
  const next = random(`vat:${seed}`)
  const body = `${Array.from({ length: 7 }, () => Math.floor(next() * 10)).join('')}${office}`
  let total = 0
  for (let index = 0; index < 10; index += 1) {
    const digit = Number(body[index])
    if (index % 2 === 0) total += digit
    else total += digit * 2 > 9 ? digit * 2 - 9 : digit * 2
  }
  return `${body}${(10 - (total % 10)) % 10}`
}
/** An Italian IBAN with its CIN and check digits, on a bank code no real bank uses. */
function iban(seed: string, abi = '99010') {
  const next = random(`iban:${seed}`)
  const cab = Array.from({ length: 5 }, () => Math.floor(next() * 10)).join('')
  const account = Array.from({ length: 12 }, () => Math.floor(next() * 10)).join('')
  const bban = `${checkLetter(`${abi}${cab}${account}`)}${abi}${cab}${account}`
  const digits = `${bban}IT00`.replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55))
  let rest = 0
  for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97
  return `IT${pad(98 - rest)}${bban}`
}
const digits = (seed: string, length: number) => {
  const next = random(`digits:${seed}`)
  return Array.from({ length }, (_, index) => (index === 0 ? 1 + Math.floor(next() * 9) : Math.floor(next() * 10))).join('')
}

// --- Collective agreements --------------------------------------------------------------------

type CcnlId = 'C011' | 'H011' | 'H05Y' | 'I100'
type Ccnl = {
  /** The CNEL code, which the payslip must show. */
  id: CcnlId
  name: Text
  /** Monthly payments a year: 13, or 14 with the fourteenth. */
  months: 13 | 14
  weeklyHours: number
  /** Hours that divide the monthly pay into the hourly rate. */
  divisor: number
  /** Monthly minimum by level in force in November 2026, contingency and EDR included. */
  levels: Record<string, number>
  /** Overtime premium on the first hours of a day, and after them. */
  overtime: { first: number; firstHours: number; after: number }
  /** Premium on ordinary night hours of shift workers. */
  night: number
  /** Paid holiday hours a year at full time, and reduced hours (ROL and former holidays). */
  holidayHours: number
  rolHours: number
}

const ccnls: Record<CcnlId, Ccnl> = {
  C011: {
    id: 'C011',
    name: { en: 'Metalworking industry', it: 'Metalmeccanico industria' },
    months: 13,
    weeklyHours: 40,
    divisor: 173,
    levels: { D1: 1784.94, D2: 1979.37, C1: 2022.12, C2: 2064.88, C3: 2211.43, B1: 2370.33, B2: 2542.98, B3: 2838.99, A1: 2907.01 },
    overtime: { first: 0.25, firstHours: 2, after: 0.3 },
    night: 0.2,
    holidayHours: 160,
    rolHours: 104,
  },
  H011: {
    id: 'H011',
    name: { en: 'Tertiary, distribution and services', it: 'Commercio terziario, distribuzione e servizi' },
    months: 14,
    weeklyHours: 40,
    divisor: 168,
    levels: { Q: 3044.98, I: 2558.8, II: 2280.93, III: 2022.31, IV: 1816.68, V: 1689.63, VI: 1568.09, VII: 1420.2 },
    overtime: { first: 0.15, firstHours: 8, after: 0.2 },
    night: 0.15,
    holidayHours: 160,
    rolHours: 104,
  },
  H05Y: {
    id: 'H05Y',
    name: { en: 'Restaurants and bars (FIPE)', it: 'Pubblici esercizi, ristorazione e turismo (FIPE)' },
    months: 14,
    weeklyHours: 40,
    divisor: 172,
    levels: { QA: 2462.96, QB: 2271.61, '1': 2107.68, '2': 1916.35, '3': 1800.73, '4': 1692.69, '5': 1580.09, '6S': 1514.83, '6': 1491.57, '7': 1390.2 },
    overtime: { first: 0.3, firstHours: 8, after: 0.3 },
    night: 0.25,
    holidayHours: 160,
    rolHours: 72,
  },
  // Logistics: the payroll engine doesn't cover this agreement yet (PRD, open question 14); these minimums are the
  // group's own figures, to check against the agreement's table before they feed a real payslip.
  I100: {
    id: 'I100',
    name: { en: 'Logistics, freight transport and shipping', it: 'Logistica, trasporto merci e spedizione' },
    months: 14,
    weeklyHours: 39,
    divisor: 169,
    levels: { Q: 2785.4, '1': 2548.2, '2': 2356.1, '3S': 2236.6, '3': 2168.3, '4': 2054.9, '5': 1968.7, '6': 1842.5 },
    overtime: { first: 0.3, firstHours: 2, after: 0.3 },
    night: 0.25,
    holidayHours: 160,
    rolHours: 104,
  },
}

// --- Companies --------------------------------------------------------------------------------

type WorkModel = 'rotating-shifts' | 'service-shifts' | 'fixed-hours' | 'flexible-hours' | 'remote'

type Department = { id: string; entityId: string; name: Text; workModel: WorkModel; headId?: string }
/** A legal company. A group has several; the others are their own only entity. */
type Entity = {
  id: string
  name: string
  vatNumber: string
  ccnl: CcnlId
  address: string
  /** Employer INPS contributions on gross pay, and the INAIL premium rate. */
  employerRate: number
  inailRate: number
}
type Company = {
  id: CompanyId
  name: string
  legalName: string
  sector: Text
  city: string
  province: string
  /** Regional and municipal IRPEF surtax brackets (rates on income up to each limit). */
  region: 'lombardia' | 'emilia-romagna' | 'piemonte'
  entities: Entity[]
  departments: Department[]
  /** The person who signs and decides; the owner or the general manager. */
  ownerId: string
  /** The labour consultant who signs the filings. */
  advisor: { name: string; firm: string; email: string }
  bank: { name: string; iban: string }
  inpsNumber: string
  /** Pay day: a day of the next month, or of the same month. */
  payDay: { day: number; sameMonth: boolean }
  /** Above these the super agent asks a person (expenses, incentives). */
  /** `hotelNight`: the expense policy's cap for a night in a hotel, when the company sets one. */
  thresholds: { expense: number; incentive: number; hotelNight?: number }
  /** What the switcher shows under the name. */
  tagline: Text
}

const advisorMarelli = { name: 'Elena Marelli', firm: 'Studio Marelli & Associati', email: 'elena.marelli@studiomarelli.example' }

const companies: Company[] = [
  {
    id: 'lumen',
    name: 'Officine Lumen',
    legalName: 'Officine Lumen S.r.l.',
    sector: { en: 'Mechanical engineering', it: 'Manifattura meccanica' },
    city: 'Bergamo',
    province: 'BG',
    region: 'lombardia',
    entities: [{ id: 'lumen', name: 'Officine Lumen S.r.l.', vatNumber: vatNumber('lumen', '016'), ccnl: 'C011', address: 'via dei Tessitori 18, 24126 Bergamo', employerRate: 0.2998, inailRate: 0.031 }],
    departments: [
      { id: 'assembly', entityId: 'lumen', name: { en: 'Assembly', it: 'Montaggio' }, workModel: 'rotating-shifts', headId: 'lumen-sergio-valli' },
      { id: 'machining', entityId: 'lumen', name: { en: 'Machining', it: 'Lavorazioni meccaniche' }, workModel: 'rotating-shifts', headId: 'lumen-fabio-cortesi' },
      { id: 'quality', entityId: 'lumen', name: { en: 'Quality', it: 'Qualità' }, workModel: 'fixed-hours', headId: 'lumen-paolo-rinaldi' },
      { id: 'warehouse', entityId: 'lumen', name: { en: 'Warehouse and shipping', it: 'Magazzino e spedizioni' }, workModel: 'fixed-hours', headId: 'lumen-ivan-bonomi' },
      // Flexible hours with two remote days a week, under an individual agreement (R17).
      { id: 'offices', entityId: 'lumen', name: { en: 'Offices', it: 'Uffici' }, workModel: 'flexible-hours', headId: 'lumen-chiara-rota' },
    ],
    ownerId: 'lumen-andrea-ferri',
    advisor: advisorMarelli,
    bank: { name: 'Banca Orobica', iban: iban('lumen-bank', '99010') },
    inpsNumber: digits('lumen-inps', 10),
    payDay: { day: 10, sameMonth: false },
    thresholds: { expense: 500, incentive: 2000, hotelNight: 180 },
    tagline: { en: 'Mechanical engineering · Bergamo', it: 'Manifattura meccanica · Bergamo' },
  },
  {
    id: 'faro',
    name: 'Studio Faro',
    legalName: 'Studio Faro S.r.l.',
    sector: { en: 'Digital agency and engineering', it: 'Agenzia digitale e ingegneria' },
    city: 'Milano',
    province: 'MI',
    region: 'lombardia',
    entities: [{ id: 'faro', name: 'Studio Faro S.r.l.', vatNumber: vatNumber('faro', '015'), ccnl: 'H011', address: 'via Carlo Farini 41, 20159 Milano', employerRate: 0.2868, inailRate: 0.005 }],
    departments: [
      { id: 'management', entityId: 'faro', name: { en: 'Management', it: 'Direzione' }, workModel: 'flexible-hours', headId: 'faro-giulia-negri' },
      { id: 'projects', entityId: 'faro', name: { en: 'Projects', it: 'Progetti' }, workModel: 'flexible-hours', headId: 'faro-marco-ponti' },
      { id: 'development', entityId: 'faro', name: { en: 'Development', it: 'Sviluppo' }, workModel: 'flexible-hours', headId: 'faro-tommaso-bassi' },
      { id: 'design', entityId: 'faro', name: { en: 'Design', it: 'Design' }, workModel: 'flexible-hours', headId: 'faro-chiara-fontana' },
      { id: 'engineering', entityId: 'faro', name: { en: 'Engineering', it: 'Ingegneria' }, workModel: 'flexible-hours', headId: 'faro-luca-bernasconi' },
      { id: 'administration', entityId: 'faro', name: { en: 'Administration and sales', it: 'Amministrazione e commerciale' }, workModel: 'fixed-hours', headId: 'faro-elena-rota' },
    ],
    ownerId: 'faro-giulia-negri',
    advisor: advisorMarelli,
    bank: { name: 'Banca del Naviglio', iban: iban('faro-bank', '99020') },
    inpsNumber: digits('faro-inps', 10),
    payDay: { day: 27, sameMonth: true },
    thresholds: { expense: 500, incentive: 2000 },
    tagline: { en: 'Digital agency and engineering · Milano', it: 'Agenzia digitale e ingegneria · Milano' },
  },
  {
    id: 'sette-archi',
    name: 'Trattoria Sette Archi',
    legalName: 'Trattoria Sette Archi S.n.c.',
    sector: { en: 'Restaurant', it: 'Ristorazione' },
    city: 'Bologna',
    province: 'BO',
    region: 'emilia-romagna',
    entities: [{ id: 'sette-archi', name: 'Trattoria Sette Archi S.n.c.', vatNumber: vatNumber('sette-archi', '037'), ccnl: 'H05Y', address: 'via Santo Stefano 77, 40125 Bologna', employerRate: 0.2894, inailRate: 0.012 }],
    departments: [
      { id: 'kitchen', entityId: 'sette-archi', name: { en: 'Kitchen', it: 'Cucina' }, workModel: 'service-shifts', headId: 'sette-archi-matteo-rinaldi' },
      { id: 'dining', entityId: 'sette-archi', name: { en: 'Dining room', it: 'Sala' }, workModel: 'service-shifts', headId: 'sette-archi-laura-venturi' },
    ],
    ownerId: 'sette-archi-rosa-gualandi',
    advisor: { name: 'Paola Ferrara', firm: 'Studio Ferrara Consulenza del Lavoro', email: 'paola.ferrara@studioferrara.example' },
    bank: { name: 'Cassa di Risparmio delle Torri', iban: iban('sette-archi-bank', '99030') },
    inpsNumber: digits('sette-archi-inps', 10),
    payDay: { day: 10, sameMonth: false },
    thresholds: { expense: 300, incentive: 2000 },
    tagline: { en: 'Restaurant · Bologna', it: 'Ristorazione · Bologna' },
  },
  {
    id: 'altea',
    name: 'Gruppo Altea',
    legalName: 'Gruppo Altea S.p.A.',
    sector: { en: 'Services and logistics', it: 'Servizi e logistica' },
    city: 'Torino',
    province: 'TO',
    region: 'piemonte',
    entities: [
      { id: 'altea-logistica', name: 'Altea Logistica S.r.l.', vatNumber: vatNumber('altea-logistica', '001'), ccnl: 'I100', address: 'corso Romania 460, 10156 Torino', employerRate: 0.3012, inailRate: 0.028 },
      { id: 'altea-servizi', name: 'Altea Servizi S.r.l.', vatNumber: vatNumber('altea-servizi', '015'), ccnl: 'H011', address: 'viale Monza 265, 20126 Milano', employerRate: 0.2903, inailRate: 0.006 },
      { id: 'altea-facility', name: 'Altea Facility S.r.l.', vatNumber: vatNumber('altea-facility', '001'), ccnl: 'H011', address: 'via Pietro Cossa 280, 10151 Torino', employerRate: 0.2903, inailRate: 0.025 },
    ],
    departments: [
      { id: 'warehouse-north', entityId: 'altea-logistica', name: { en: 'Turin North warehouse', it: 'Magazzino Torino Nord' }, workModel: 'rotating-shifts', headId: 'altea-roberto-bosio' },
      { id: 'warehouse-south', entityId: 'altea-logistica', name: { en: 'Turin South warehouse', it: 'Magazzino Torino Sud' }, workModel: 'rotating-shifts', headId: 'altea-anna-merlo' },
      { id: 'warehouse-novara-asti', entityId: 'altea-logistica', name: { en: 'Novara and Asti', it: 'Novara e Asti' }, workModel: 'rotating-shifts', headId: 'altea-carlo-pent' },
      { id: 'transport', entityId: 'altea-logistica', name: { en: 'Transport', it: 'Trasporti' }, workModel: 'service-shifts', headId: 'altea-elisa-testa' },
      { id: 'logistics-admin', entityId: 'altea-logistica', name: { en: 'Administration', it: 'Amministrazione' }, workModel: 'fixed-hours', headId: 'altea-giada-sola' },
      { id: 'logistics-hr', entityId: 'altea-logistica', name: { en: 'People and HR', it: 'Persone e HR' }, workModel: 'flexible-hours', headId: 'altea-piero-viale' },
      { id: 'customer-care', entityId: 'altea-servizi', name: { en: 'Customer care', it: 'Assistenza clienti' }, workModel: 'service-shifts', headId: 'altea-marta-ferrero' },
      { id: 'sales', entityId: 'altea-servizi', name: { en: 'Sales', it: 'Commerciale' }, workModel: 'flexible-hours', headId: 'altea-stefano-brivio' },
      { id: 'services-admin', entityId: 'altea-servizi', name: { en: 'Administration and IT', it: 'Amministrazione e IT' }, workModel: 'flexible-hours', headId: 'altea-luisa-gili' },
      { id: 'sites', entityId: 'altea-facility', name: { en: 'Sites', it: 'Cantieri' }, workModel: 'service-shifts', headId: 'altea-davide-sala' },
      { id: 'facility-office', entityId: 'altea-facility', name: { en: 'Coordination', it: 'Coordinamento' }, workModel: 'fixed-hours', headId: 'altea-paolo-vallone' },
    ],
    ownerId: 'altea-federico-gallo',
    advisor: advisorMarelli,
    bank: { name: 'Banca Subalpina', iban: iban('altea-bank', '99040') },
    inpsNumber: digits('altea-inps', 10),
    payDay: { day: 27, sameMonth: true },
    thresholds: { expense: 500, incentive: 2000 },
    tagline: { en: 'Services and logistics · Turin · 3 companies', it: 'Servizi e logistica · Torino · 3 società' },
  },
]

const companyOf = (id: CompanyId) => companies.find((company) => company.id === id)!

// --- People -----------------------------------------------------------------------------------

type EmployeeContract = 'permanent' | 'fixed-term' | 'apprenticeship' | 'intermittent' | 'executive'
/** Who works with a company without being its employee: the eight kinds of artboard R3. */
type ContractorContract =
  | 'vat-flat-rate'
  | 'vat-ordinary'
  | 'occasional'
  | 'coordinated'
  | 'director'
  | 'sales-agent'
  | 'performer'
  | 'agency-worker'
  | 'intern'
const contractorContracts: readonly ContractorContract[] = ['vat-flat-rate', 'vat-ordinary', 'occasional', 'coordinated', 'director', 'sales-agent', 'performer', 'agency-worker', 'intern']
const isContractor = (contract?: string) => contractorContracts.includes(contract as ContractorContract)
/** The kind a list of collaborators groups by: both VAT schemes are one kind, with the scheme as its detail. */
type CollaborationKind = 'vat' | Exclude<ContractorContract, 'vat-flat-rate' | 'vat-ordinary'>
const collaborationKindOf = (contract: ContractorContract): CollaborationKind => (contract === 'vat-flat-rate' || contract === 'vat-ordinary' ? 'vat' : contract)

/** What a collaborator's month asks for: the invoice or receipt checked against the agreed fee, the step still
 *  missing before they start, or where they are paid instead (the payslip, the agency's invoice). */
type CollaborationMonth =
  | 'invoice-matches'
  | 'invoice-differs'
  | 'missing-stamp'
  | 'first-invoice-next-month'
  | 'invite-pending'
  | 'invite-expired'
  | 'receipt-matches'
  | 'notice-to-send'
  | 'permit-to-request'
  | 'in-payroll'
  | 'agency-invoice'

/** A collaborator's engagement as the list of collaborators shows it (artboard R3). */
type Collaboration = {
  /** The word under the kind: the tax scheme, the days, the agency, the mandate. */
  detail: Text
  month: CollaborationMonth
  /** What goes with the month: a receipt, a date, the hours of an agency worker. */
  monthNote?: Text
  /** How far the year has gone toward the limit that applies: €85,000 for the flat-rate scheme (only what this
   *  company paid), €5,000 for occasional work, the ENASARCO cap, the months of an internship or a mission. */
  threshold?: { used: number; of: number; unit: 'euro' | 'months' }
  /** The next deadline; a watch with no day of its own (a limit coming close) has no date. */
  next?: { date?: string; what: Text }
  /** The risk that the engagement is employment in disguise; `none` where it can't apply. */
  risk: 'low' | 'watch' | 'high' | 'none'
  /** The temp agency, for an agency worker. */
  agency?: string
  /** Hours worked in November, for an agency worker. */
  hours?: number
}
type ShiftTeam = 'A' | 'B' | 'C'

/** Hours a person has left at the end of November, and what the employer owes as severance (TFR). */
type Balances = { holidayHours: number; rolHours: number; hoursBank: number; tfr: number }

type Worker = {
  id: string
  companyId: CompanyId
  entityId: string
  departmentId: string
  kind: 'employee' | 'contractor'
  first: string
  last: string
  gender: 'F' | 'M'
  birthDate: string
  birthPlace: string
  taxCode: string
  email: string
  phone: string
  iban: string
  role: Text
  /** active; starting (signed, begins after today); leaving (last day set). */
  status: 'active' | 'starting' | 'leaving'
  startsOn: string
  /** The last day of a fixed-term contract, or of someone who is leaving. */
  endsOn?: string
  contract: EmployeeContract | ContractorContract
  ccnl?: CcnlId
  level?: string
  /** A level that changed inside the dataset's months: the level before, and from when the new one holds. */
  levelBefore?: { level: string; until: string }
  /** 1 is full time; a part-time that started inside the months says from when. */
  partTime: number
  partTimeFrom?: string
  /** Monthly amount above the minimum (superminimo), at full time. */
  aboveMinimum: number
  /** Monthly pay agreed outside the CCNL tables, for an executive. */
  monthlyPay?: number
  team?: ShiftTeam
  workModel: WorkModel
  /** Weekdays worked from home (1 Monday … 5 Friday). */
  remoteDays?: number[]
  managerId?: string
  probationEnds?: string
  /** Extensions already used on a fixed-term contract (at most 4). */
  extensions?: number
  /** An intermittent worker who must answer the call is paid a standby allowance. */
  onCall?: 'with-obligation' | 'without-obligation'
  /** Electronic meal voucher a day worked, if any. */
  mealVoucher?: number
  /** A contractor's agreed fee, how it's paid, and the withholding on it. */
  fee?: { amount: number; per: FeePer; withholding: number }
  /** How a collaborator works with the company this month and this year. */
  collaboration?: Collaboration
  contractorVat?: string
  /** Works on a laptop of the company, a car, a badge. */
  balances: Balances
}

/** How a fee is counted. `commission` is a share of the sales, in `amount` (0.08 is 8%); `total` is one sum for the job. */
type FeePer = 'month' | 'tranche' | 'delivery' | 'service' | 'day' | 'hour' | 'event' | 'total' | 'commission'

type PersonSpec = {
  /** Set only when two people share a name. */
  id?: string
  first: string
  last: string
  gender: 'F' | 'M'
  departmentId: string
  role: Text
  level?: string
  contract?: Worker['contract']
  startsOn?: string
  birthDate?: string
  birthPlace?: keyof typeof places
} & Partial<Omit<Worker, 'id' | 'companyId' | 'first' | 'last' | 'gender' | 'departmentId' | 'role' | 'birthPlace'>>

/** Comuni with their cadastral code, for birth places and tax codes. */
const places = {
  Bergamo: 'A794',
  Seriate: 'I628',
  Treviglio: 'L400',
  Dalmine: 'D245',
  Brescia: 'B157',
  Lecco: 'E507',
  Milano: 'F205',
  Monza: 'F704',
  Como: 'C933',
  Bologna: 'A944',
  Modena: 'F257',
  Imola: 'E289',
  Ferrara: 'D548',
  Torino: 'L219',
  Novara: 'F952',
  Asti: 'A479',
  Cuneo: 'D205',
  Napoli: 'F839',
  Palermo: 'G273',
  Bari: 'A662',
  Accra: 'Z318',
  Casablanca: 'Z330',
  Bucarest: 'Z129',
  Tirana: 'Z100',
} as const
type Place = keyof typeof places

const regionalPlaces: Record<CompanyId, Place[]> = {
  lumen: ['Bergamo', 'Seriate', 'Treviglio', 'Dalmine', 'Brescia', 'Lecco', 'Bergamo', 'Napoli'],
  faro: ['Milano', 'Monza', 'Como', 'Milano', 'Lecco', 'Bari', 'Palermo'],
  'sette-archi': ['Bologna', 'Modena', 'Imola', 'Ferrara', 'Bologna', 'Napoli'],
  altea: ['Torino', 'Novara', 'Asti', 'Cuneo', 'Torino', 'Milano', 'Palermo', 'Bucarest', 'Tirana', 'Casablanca'],
}

const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

const mailDomain: Record<CompanyId, string> = { lumen: 'officinelumen.example', faro: 'studiofaro.example', 'sette-archi': 'settearchi.example', altea: 'gruppoaltea.example' }

function entityOf(companyId: CompanyId, departmentId: string) {
  const company = companyOf(companyId)
  const entityId = company.departments.find((department) => department.id === departmentId)?.entityId ?? company.entities[0]!.id
  return company.entities.find((entity) => entity.id === entityId)!
}

function balancesFor(id: string, ccnl: CcnlId | undefined, partTime: number): Balances {
  const next = random(`balances:${id}`)
  const agreement = ccnl ? ccnls[ccnl] : undefined
  if (!agreement) return { holidayHours: 0, rolHours: 0, hoursBank: 0, tfr: 0 }
  return {
    holidayHours: Math.round((agreement.holidayHours * (0.2 + next() * 0.45) * partTime) / 4) * 4,
    rolHours: Math.round(agreement.rolHours * (0.15 + next() * 0.5) * partTime),
    hoursBank: Math.round(next() * 24 - 4),
    tfr: cents(1500 + next() * 14000),
  }
}

function person(companyId: CompanyId, spec: PersonSpec, index: number): Worker {
  const next = random(`person:${companyId}:${spec.first}:${spec.last}:${index}`)
  const entity = entityOf(companyId, spec.departmentId)
  const contract = spec.contract ?? 'permanent'
  const kind = isContractor(contract) ? 'contractor' : 'employee'
  const ccnl = kind === 'employee' ? (spec.ccnl ?? entity.ccnl) : undefined
  // Someone born on a given day starts working at 19 at the earliest.
  const earliest = spec.birthDate ? Number(spec.birthDate.slice(0, 4)) + 19 : 2004
  const startsOn = spec.startsOn ?? `${Math.min(2026, Math.max(earliest, 2004 + Math.floor(next() * 21)))}-${pad(1 + Math.floor(next() * 10))}-01`
  // Born at least 19 years before starting, and no later than 2006.
  const birthYear = Math.min(1962 + Math.floor(next() * 40), Number(startsOn.slice(0, 4)) - 19, 2006)
  const birthDate = spec.birthDate ?? `${birthYear}-${pad(1 + Math.floor(next() * 12))}-${pad(1 + Math.floor(next() * 28))}`
  const birthPlace: Place = spec.birthPlace ?? pick(regionalPlaces[companyId], next())
  const id = spec.id ?? `${companyId}-${slug(`${spec.first} ${spec.last}`)}`
  const partTime = spec.partTime ?? 1
  const department = companyOf(companyId).departments.find((one) => one.id === spec.departmentId)!
  return {
    id,
    companyId,
    entityId: entity.id,
    departmentId: spec.departmentId,
    kind,
    first: spec.first,
    last: spec.last,
    gender: spec.gender,
    birthDate,
    birthPlace,
    taxCode: taxCode(spec.first, spec.last, birthDate, spec.gender, places[birthPlace]),
    email: spec.email ?? `${slug(spec.first)}.${slug(spec.last)}@${mailDomain[companyId]}`,
    phone: spec.phone ?? `+39 3${pad(Math.floor(next() * 50) + 20)} ${digits(`${id}:phone`, 3)} ${digits(`${id}:phone2`, 4)}`,
    iban: spec.iban ?? iban(id, pick(['99110', '99120', '99130', '99140'], next())),
    role: spec.role,
    status: spec.status ?? 'active',
    startsOn,
    endsOn: spec.endsOn,
    contract,
    ccnl,
    level: kind === 'employee' ? spec.level : undefined,
    levelBefore: spec.levelBefore,
    partTime,
    partTimeFrom: spec.partTimeFrom,
    aboveMinimum: spec.aboveMinimum ?? (kind === 'employee' && contract !== 'intermittent' && contract !== 'apprenticeship' ? aboveMinimumRange[companyId][0] + Math.round(next() * aboveMinimumRange[companyId][1]) * 10 : 0),
    monthlyPay: spec.monthlyPay,
    team: spec.team,
    workModel: spec.workModel ?? department.workModel,
    remoteDays: spec.remoteDays,
    // A department's head reports to whoever the spec names (nobody, for the owner); everyone else to the head.
    managerId: 'managerId' in spec ? spec.managerId : department.headId,
    probationEnds: spec.probationEnds,
    extensions: spec.extensions,
    onCall: spec.onCall,
    mealVoucher: spec.mealVoucher,
    fee: spec.fee,
    collaboration: spec.collaboration,
    contractorVat: contract === 'vat-flat-rate' || contract === 'vat-ordinary' || contract === 'sales-agent' || contract === 'performer' ? vatNumber(id, '016') : undefined,
    balances: spec.balances ?? balancesFor(id, ccnl, partTime),
  }
}

const t = (en: string, it: string): Text => ({ en, it })

/** The company's usual superminimo: a floor and how many tens of euros above it. */
const aboveMinimumRange: Record<CompanyId, [number, number]> = { lumen: [120, 36], faro: [80, 30], 'sette-archi': [0, 10], altea: [60, 30] }

// Officine Lumen: 42 people in five departments, three shift teams in assembly and machining.
const lumenCast: PersonSpec[] = [
  { first: 'Andrea', last: 'Ferri', gender: 'M', departmentId: 'offices', role: t('Owner and managing director', 'Titolare'), contract: 'executive', level: 'DIR', monthlyPay: 7200, startsOn: '2009-03-02', birthDate: '1971-06-14', birthPlace: 'Bergamo', managerId: undefined },
  { first: 'Chiara', last: 'Rota', gender: 'F', departmentId: 'offices', role: t('HR manager', 'Responsabile HR'), level: 'B2', startsOn: '2014-09-01', birthDate: '1983-02-21', birthPlace: 'Bergamo', managerId: 'lumen-andrea-ferri' },
  { first: 'Marco', last: 'Riva', gender: 'M', departmentId: 'offices', role: t('Sales manager', 'Responsabile commerciale'), level: 'B3', startsOn: '2012-01-09', birthDate: '1979-10-03', birthPlace: 'Treviglio', managerId: 'lumen-andrea-ferri' },
  { first: 'Federica', last: 'Moretti', gender: 'F', departmentId: 'offices', role: t('Accounts clerk', 'Impiegata amministrativa'), level: 'C3', startsOn: '2017-04-03', birthDate: '1988-12-11', birthPlace: 'Seriate' },
  { first: 'Paola', last: 'Vitali', gender: 'F', departmentId: 'offices', role: t('Payroll and accounts clerk', 'Impiegata paghe e contabilità'), level: 'C2', partTime: 0.75, partTimeFrom: '2026-11-01', startsOn: '2019-02-04', birthDate: '1990-05-27', birthPlace: 'Dalmine' },
  { first: 'Ilaria', last: 'Previtali', gender: 'F', departmentId: 'offices', role: t('Purchasing clerk', 'Impiegata acquisti'), level: 'C2', startsOn: '2026-09-14', probationEnds: '2026-12-12', birthDate: '1996-08-30', birthPlace: 'Bergamo' },
  { first: 'Sergio', last: 'Valli', gender: 'M', departmentId: 'assembly', role: t('Head of assembly', 'Capo reparto'), level: 'B1', startsOn: '2006-05-02', birthDate: '1968-03-09', birthPlace: 'Bergamo', managerId: 'lumen-andrea-ferri' },
  { first: 'Davide', last: 'Locatelli', gender: 'M', departmentId: 'assembly', role: t('Fitter', 'Operaio montatore'), level: 'C2', aboveMinimum: 0, team: 'C', startsOn: '2015-10-05', birthDate: '1986-07-19', birthPlace: 'Seriate', balances: { holidayHours: 72, rolHours: 40, hoursBank: 11, tfr: 21480.6 } },
  { first: 'Stefano', last: 'Pozzi', gender: 'M', departmentId: 'assembly', role: t('Fitter', 'Operaio montatore'), level: 'C2', team: 'B', balances: { holidayHours: 56, rolHours: 36, hoursBank: 14, tfr: 16220.4 } },
  { first: 'Marco', last: 'Gotti', gender: 'M', departmentId: 'assembly', role: t('Fitter', 'Operaio montatore'), level: 'C2', team: 'C', balances: { holidayHours: 64, rolHours: 52, hoursBank: 6, tfr: 12904.1 } },
  { first: 'Paolo', last: 'Gatti', gender: 'M', departmentId: 'assembly', role: t('Fitter', 'Operaio montatore'), level: 'C2', team: 'A', balances: { holidayHours: 48, rolHours: 30, hoursBank: 9, tfr: 18750.3 } },
  { first: 'Cristian', last: 'Mazzola', gender: 'M', departmentId: 'assembly', role: t('Fitter', 'Operaio montatore'), level: 'C1', team: 'C', balances: { holidayHours: 40, rolHours: 28, hoursBank: 3, tfr: 6340.8 } },
  { first: 'Davide', last: 'Beretta', gender: 'M', departmentId: 'assembly', role: t('Fitter and crane operator', 'Operaio montatore e gruista'), level: 'C2', team: 'A' },
  { first: 'Tommaso', last: 'Bonetti', gender: 'M', departmentId: 'assembly', role: t('Assembly technician', 'Tecnico di montaggio'), level: 'C3', team: 'B' },
  { first: 'Roberto', last: 'Belotti', gender: 'M', departmentId: 'assembly', role: t('Fitter', 'Operaio montatore'), level: 'C2', team: 'C' },
  { first: 'Marco', last: 'Pagnoncelli', gender: 'M', departmentId: 'assembly', role: t('Shift leader', 'Capoturno'), level: 'C3', team: 'A', startsOn: '2010-06-01' },
  { first: 'Luca', last: 'Pesenti', gender: 'M', departmentId: 'machining', role: t('Machine tool operator', 'Operatore macchine utensili'), level: 'C3', levelBefore: { level: 'C2', until: '2026-10-31' }, team: 'A', startsOn: '2026-02-02', birthDate: '1995-11-02', balances: { holidayHours: 52, rolHours: 64, hoursBank: 22, tfr: 2048.3 } },
  { first: 'Anna', last: 'Cattaneo', gender: 'F', departmentId: 'machining', role: t('CNC operator', 'Operatrice CNC'), level: 'C2', team: 'B', balances: { holidayHours: 60, rolHours: 44, hoursBank: 18, tfr: 9876.5 } },
  { first: 'Matteo', last: 'Gritti', gender: 'M', departmentId: 'machining', role: t('Turner', 'Tornitore'), level: 'C2', team: 'B', contract: 'fixed-term', startsOn: '2025-12-16', endsOn: '2026-12-15', extensions: 1 },
  { first: 'Gianluca', last: 'Zanchi', gender: 'M', departmentId: 'machining', role: t('Miller', 'Fresatore'), level: 'C2', team: 'B', balances: { holidayHours: 44, rolHours: 50, hoursBank: 20, tfr: 11120.7 } },
  { first: 'Fabio', last: 'Cortesi', gender: 'M', departmentId: 'machining', role: t('Head of machining', 'Capo reparto'), level: 'B1', startsOn: '2008-02-11', managerId: 'lumen-andrea-ferri' },
  { first: 'Mirko', last: 'Bonfanti', gender: 'M', departmentId: 'machining', role: t('Machine operator, on call', 'Operatore macchine, a chiamata'), level: 'D2', contract: 'intermittent', onCall: 'without-obligation', startsOn: '2025-04-07', birthDate: '2003-01-15' },
  { first: 'Sara', last: 'Colombo', gender: 'F', departmentId: 'machining', role: t('CNC operator', 'Operatrice CNC'), level: 'C2', status: 'starting', startsOn: '2026-12-01', probationEnds: '2027-02-28', birthDate: '1997-03-14', birthPlace: 'Seriate', balances: { holidayHours: 0, rolHours: 0, hoursBank: 0, tfr: 0 } },
  { first: 'Paolo', last: 'Rinaldi', gender: 'M', departmentId: 'quality', role: t('Quality manager', 'Responsabile qualità'), level: 'B2', startsOn: '2011-09-05', managerId: 'lumen-andrea-ferri' },
  { first: 'Elisa', last: 'Brembilla', gender: 'F', departmentId: 'quality', role: t('Quality technician', 'Tecnica della qualità'), level: 'C3', startsOn: '2018-03-12' },
  { first: 'Ivan', last: 'Bonomi', gender: 'M', departmentId: 'warehouse', role: t('Warehouse manager and driver', 'Responsabile magazzino e autista'), level: 'C3', startsOn: '2013-04-15', managerId: 'lumen-andrea-ferri' },
  { first: 'Giorgio', last: 'Mazzoleni', gender: 'M', departmentId: 'warehouse', role: t('Warehouse worker', 'Magazziniere'), level: 'C2', status: 'leaving', endsOn: '2026-11-30', startsOn: '2016-07-04', balances: { holidayHours: -4, rolHours: 0, hoursBank: 0, tfr: 14820.4 } },
  { first: 'Omar', last: 'Ghisleni', gender: 'M', departmentId: 'warehouse', role: t('Forklift operator', 'Carrellista'), level: 'C1' },
]

// Studio Faro: 18 employees with flexible hours and remote days, 23 collaborators of eight kinds (artboard R3).
const faroCast: PersonSpec[] = [
  { first: 'Giulia', last: 'Negri', gender: 'F', departmentId: 'management', role: t('Managing director and legal representative', 'Direttrice e legale rappresentante'), level: 'Q', aboveMinimum: 1400, startsOn: '2015-02-02', birthDate: '1978-04-08', birthPlace: 'Milano', managerId: undefined },
  { first: 'Marco', last: 'Ponti', gender: 'M', departmentId: 'projects', role: t('Project manager', 'Responsabile di progetto'), level: 'I', aboveMinimum: 380, remoteDays: [5], managerId: 'faro-giulia-negri' },
  { first: 'Tommaso', last: 'Bassi', gender: 'M', departmentId: 'development', role: t('Senior developer', 'Sviluppatore senior'), level: 'II', aboveMinimum: 320, remoteDays: [2, 4], managerId: 'faro-marco-ponti' },
  { first: 'Alice', last: 'Moretti', gender: 'F', departmentId: 'development', role: t('Developer', 'Sviluppatrice'), level: 'III', remoteDays: [2, 4] },
  { first: 'Sara', last: 'Villa', gender: 'F', departmentId: 'development', role: t('Developer', 'Sviluppatrice'), level: 'III', remoteDays: [4] },
  { first: 'Davide', last: 'Colombo', gender: 'M', departmentId: 'development', role: t('Developer', 'Sviluppatore'), level: 'III', remoteDays: [1, 5] },
  { first: 'Chiara', last: 'Fontana', gender: 'F', departmentId: 'design', role: t('Head of design', 'Responsabile design'), level: 'II', aboveMinimum: 240, remoteDays: [1, 5], managerId: 'faro-giulia-negri' },
  { first: 'Marta', last: 'Riva', gender: 'F', departmentId: 'design', role: t('Designer', 'Designer'), level: 'III', remoteDays: [2, 3] },
  { first: 'Luca', last: 'Bernasconi', gender: 'M', departmentId: 'engineering', role: t('Engineer', 'Ingegnere'), level: 'I', aboveMinimum: 260, managerId: 'faro-giulia-negri' },
  { first: 'Elena', last: 'Rota', gender: 'F', departmentId: 'administration', role: t('Head of administration', 'Responsabile amministrazione'), level: 'II', remoteDays: [3], managerId: 'faro-giulia-negri' },
  { first: 'Federica', last: 'Lanza', gender: 'F', departmentId: 'administration', role: t('Account manager', 'Commerciale'), level: 'III', startsOn: '2022-01-15', aboveMinimum: 300, remoteDays: [5] },
  { first: 'Omar', last: 'Haddad', gender: 'M', departmentId: 'development', role: t('Developer', 'Sviluppatore'), level: 'IV', contract: 'apprenticeship', startsOn: '2025-09-01', birthDate: '2001-06-21', birthPlace: 'Casablanca', remoteDays: [3] },
  // The 23 collaborators of artboard R3, of eight kinds. Nine with a VAT number of their own…
  { first: 'Irene', last: 'Galli', gender: 'F', departmentId: 'design', role: t('UX designer', 'UX designer'), contract: 'vat-flat-rate', startsOn: '2026-01-01', endsOn: '2026-12-31', fee: { amount: 3100, per: 'tranche', withholding: 0 }, managerId: 'faro-giulia-negri',
    collaboration: { detail: t('flat-rate', 'forfettario'), month: 'invoice-differs', threshold: { used: 24000, of: 85000, unit: 'euro' }, next: { date: '2026-12-31', what: t('contract ends', 'fine contratto') }, risk: 'watch' } },
  { first: 'Pietro', last: 'Sala', gender: 'M', departmentId: 'development', role: t('Backend developer', 'Sviluppatore backend'), contract: 'vat-ordinary', startsOn: '2026-04-01', endsOn: '2027-03-31', fee: { amount: 3200, per: 'month', withholding: 0.2 },
    collaboration: { detail: t('ordinary', 'ordinario'), month: 'invoice-matches', risk: 'low' } },
  { first: 'Laura', last: 'Monti', gender: 'F', departmentId: 'design', role: t('Copywriter', 'Copywriter'), contract: 'vat-flat-rate', startsOn: '2025-11-03', fee: { amount: 1150, per: 'month', withholding: 0 },
    collaboration: { detail: t('flat-rate', 'forfettario'), month: 'missing-stamp', threshold: { used: 11500, of: 85000, unit: 'euro' }, risk: 'low' } },
  { first: 'Federico', last: 'Zanetti', gender: 'M', departmentId: 'engineering', role: t('Structural engineer', 'Ingegnere strutturista'), contract: 'vat-ordinary', startsOn: '2026-06-15', endsOn: '2026-12-20', fee: { amount: 3780, per: 'delivery', withholding: 0.2 },
    collaboration: { detail: t('ordinary', 'ordinario'), month: 'invoice-matches', next: { date: '2026-12-20', what: t('contract ends', 'fine contratto') }, risk: 'low' } },
  { first: 'Sofia', last: 'Barbieri', gender: 'F', departmentId: 'design', role: t('Photographer', 'Fotografa'), contract: 'vat-ordinary', startsOn: '2025-03-01', fee: { amount: 1000, per: 'service', withholding: 0.2 },
    collaboration: { detail: t('ordinary', 'ordinario'), month: 'invoice-matches', risk: 'low' } },
  { first: 'Michele', last: 'Costa', gender: 'M', departmentId: 'design', role: t('Motion designer', 'Motion designer'), contract: 'vat-flat-rate', startsOn: '2026-01-05', fee: { amount: 3100, per: 'month', withholding: 0 },
    collaboration: { detail: t('flat-rate', 'forfettario'), month: 'invoice-matches', threshold: { used: 34100, of: 85000, unit: 'euro' }, risk: 'low' } },
  { first: 'Marta', last: 'Sironi', gender: 'F', departmentId: 'engineering', role: t('Architect', 'Architetta'), contract: 'vat-ordinary', status: 'starting', startsOn: '2026-12-01', fee: { amount: 2800, per: 'month', withholding: 0.2 },
    collaboration: { detail: t('ordinary', 'ordinario'), month: 'first-invoice-next-month', next: { date: '2026-12-01', what: t('starts', 'inizio') }, risk: 'low' } },
  // Invited, not signed yet: the scheme is the one they'll state; until then the withholding applies.
  { first: 'Tommaso', last: 'Greco', gender: 'M', departmentId: 'design', role: t('Graphic designer', 'Grafico'), contract: 'vat-ordinary', status: 'starting', startsOn: '2026-12-01', fee: { amount: 1500, per: 'delivery', withholding: 0.2 },
    collaboration: { detail: t('scheme to state', 'regime da indicare'), month: 'invite-pending', monthNote: t('sent on 24/11', 'inviato il 24/11'), next: { date: '2026-12-01', what: t('the invitation expires', 'scade l’invito') }, risk: 'none' } },
  { first: 'Anna', last: 'Pellegrini', gender: 'F', departmentId: 'engineering', role: t('BIM specialist', 'BIM specialist'), contract: 'vat-ordinary', status: 'starting', startsOn: '2026-12-14', fee: { amount: 3100, per: 'month', withholding: 0.2 },
    collaboration: { detail: t('scheme to state', 'regime da indicare'), month: 'invite-expired', monthNote: t('on 17/11', 'il 17/11'), next: { date: '2026-11-17', what: t('invitation expired', 'invito scaduto') }, risk: 'none' } },
  // …three occasional workers, under €5,000 a year each…
  { first: 'Giulia', last: 'Ferri', gender: 'F', departmentId: 'design', role: t('Photographer', 'Fotografa'), contract: 'occasional', startsOn: '2026-11-18', endsOn: '2026-11-20', fee: { amount: 900, per: 'total', withholding: 0.2 },
    collaboration: { detail: t('3 days', '3 giornate'), month: 'receipt-matches', monthNote: t('no. 07/2026', 'n. 07/2026'), threshold: { used: 900, of: 5000, unit: 'euro' }, risk: 'low' } },
  { first: 'Elisa', last: 'Colombi', gender: 'F', departmentId: 'administration', role: t('Translator', 'Traduttrice'), contract: 'occasional', startsOn: '2026-11-25', endsOn: '2026-11-26', fee: { amount: 650, per: 'total', withholding: 0.2 },
    collaboration: { detail: t('2 days', '2 giornate'), month: 'receipt-matches', monthNote: t('no. 03/2026', 'n. 03/2026'), threshold: { used: 4650, of: 5000, unit: 'euro' }, next: { what: t('INPS threshold close', 'Soglia INPS vicina') }, risk: 'low' } },
  { first: 'Marco', last: 'Pasini', gender: 'M', departmentId: 'design', role: t('Sound technician', 'Tecnico audio'), contract: 'occasional', status: 'starting', startsOn: '2026-12-01', endsOn: '2026-12-02', birthDate: '1991-05-12', birthPlace: 'Milano', email: 'marco.pasini@pasiniaudio.it', fee: { amount: 600, per: 'total', withholding: 0.2 },
    collaboration: { detail: t('2 days', '2 giornate'), month: 'notice-to-send', monthNote: t('before 1/12', 'prima del 1/12'), threshold: { used: 600, of: 5000, unit: 'euro' }, next: { date: '2026-11-30', what: t('notice to the Labour Inspectorate', 'comunicazione all’Ispettorato') }, risk: 'low' } },
  // …two coordinated collaborations and two directors, paid with the payslips…
  { first: 'Andrea', last: 'Russo', gender: 'M', departmentId: 'projects', role: t('Site coordinator', 'Coordinatore di cantiere'), contract: 'coordinated', startsOn: '2026-07-01', endsOn: '2027-06-30', fee: { amount: 2000, per: 'month', withholding: 0 },
    collaboration: { detail: t('INPS separate fund', 'gestione separata'), month: 'in-payroll', monthNote: t('November payslip', 'cedolino di novembre'), risk: 'low' } },
  { first: 'Valentina', last: 'Moretti', gender: 'F', departmentId: 'engineering', role: t('BIM trainer', 'Formatrice BIM'), contract: 'coordinated', startsOn: '2026-02-01', endsOn: '2027-01-31', fee: { amount: 1600, per: 'month', withholding: 0 },
    collaboration: { detail: t('INPS separate fund', 'gestione separata'), month: 'in-payroll', monthNote: t('November payslip', 'cedolino di novembre'), risk: 'low' } },
  // Giulia Negri is also the managing director on payroll: her seat on the board is a second engagement, the same person.
  { id: 'faro-giulia-negri-board', first: 'Giulia', last: 'Negri', gender: 'F', departmentId: 'management', role: t('Chair of the board', 'Presidente del CdA'), contract: 'director', startsOn: '2024-04-28', birthDate: '1978-04-08', birthPlace: 'Milano', email: 'giulia.negri@studiofaro.example', fee: { amount: 4000, per: 'month', withholding: 0 }, managerId: undefined,
    collaboration: { detail: t('no VAT number', 'senza partita IVA'), month: 'in-payroll', monthNote: t('resolution of 28/4', 'delibera del 28/4'), next: { date: '2028-04-30', what: t('until the 2027 accounts', 'fino al bilancio 2027') }, risk: 'none' } },
  { first: 'Stefano', last: 'Lodi', gender: 'M', departmentId: 'management', role: t('Board member', 'Consigliere'), contract: 'director', startsOn: '2024-04-28', fee: { amount: 1500, per: 'month', withholding: 0 }, managerId: undefined,
    collaboration: { detail: t('no VAT number', 'senza partita IVA'), month: 'in-payroll', monthNote: t('resolution of 28/4', 'delibera del 28/4'), next: { date: '2028-04-30', what: t('until the 2027 accounts', 'fino al bilancio 2027') }, risk: 'none' } },
  // …two sales agents on commission, with ENASARCO…
  { first: 'Roberto', last: 'Villa', gender: 'M', departmentId: 'administration', role: t('Sales agent · eastern Lombardy', 'Agente · Lombardia est'), contract: 'sales-agent', startsOn: '2023-03-01', fee: { amount: 0.08, per: 'commission', withholding: 0.115 },
    collaboration: { detail: t('several principals', 'plurimandatario'), month: 'invoice-matches', monthNote: t('November commissions', 'provvigioni di novembre'), threshold: { used: 22000, of: 30478, unit: 'euro' }, next: { date: '2027-02-20', what: t('ENASARCO', 'ENASARCO') }, risk: 'low' } },
  { id: 'faro-chiara-fontana-agent', first: 'Chiara', last: 'Fontana', gender: 'F', departmentId: 'administration', role: t('Sales agent · Piedmont', 'Agente · Piemonte'), contract: 'sales-agent', startsOn: '2024-09-01', birthDate: '1983-02-14', fee: { amount: 0.06, per: 'commission', withholding: 0.115 },
    collaboration: { detail: t('several principals', 'plurimandatario'), month: 'invoice-matches', monthNote: t('November commissions', 'provvigioni di novembre'), threshold: { used: 13200, of: 30478, unit: 'euro' }, next: { date: '2027-02-20', what: t('ENASARCO', 'ENASARCO') }, risk: 'low' } },
  // …a performer for one event…
  { first: 'Luca', last: 'Ferrante', gender: 'M', departmentId: 'design', role: t('Actor and presenter', 'Attore e presentatore'), contract: 'performer', status: 'starting', startsOn: '2026-12-05', endsOn: '2026-12-05', fee: { amount: 800, per: 'event', withholding: 0.2 },
    collaboration: { detail: t('self-employed', 'autonomo'), month: 'permit-to-request', monthNote: t('before 5/12', 'prima del 5/12'), next: { date: '2026-12-04', what: t('INPS permit', 'agibilità INPS') }, risk: 'low' } },
  // …three agency workers, paid through Ponte Lavoro's invoice…
  { first: 'Fabio', last: 'Conti', gender: 'M', departmentId: 'engineering', role: t('CAD draughtsman', 'Disegnatore CAD'), contract: 'agency-worker', startsOn: '2025-03-03', endsOn: '2027-03-02', fee: { amount: 31.2, per: 'hour', withholding: 0 },
    collaboration: { detail: t('Ponte Lavoro', 'Ponte Lavoro'), agency: 'Ponte Lavoro', hours: 160, month: 'agency-invoice', monthNote: t('160 hours', '160 ore'), threshold: { used: 21, of: 24, unit: 'months' }, next: { date: '2027-03-02', what: t('mission ends', 'fine missione') }, risk: 'none' } },
  { first: 'Silvia', last: 'Bruno', gender: 'F', departmentId: 'administration', role: t('Technical secretary', 'Segreteria tecnica'), contract: 'agency-worker', startsOn: '2026-04-01', endsOn: '2027-06-30', fee: { amount: 24.8, per: 'hour', withholding: 0 },
    collaboration: { detail: t('Ponte Lavoro', 'Ponte Lavoro'), agency: 'Ponte Lavoro', hours: 152, month: 'agency-invoice', monthNote: t('152 hours', '152 ore'), threshold: { used: 8, of: 24, unit: 'months' }, risk: 'none' } },
  { first: 'Matteo', last: 'Gallo', gender: 'M', departmentId: 'engineering', role: t('Surveyor', 'Geometra'), contract: 'agency-worker', startsOn: '2025-09-15', fee: { amount: 29.5, per: 'hour', withholding: 0 },
    collaboration: { detail: t('permanent with the agency', 'indeterminato con l’agenzia'), agency: 'Ponte Lavoro', hours: 168, month: 'agency-invoice', monthNote: t('168 hours', '168 ore'), threshold: { used: 14, of: 36, unit: 'months' }, risk: 'none' } },
  // …and an intern, whose allowance goes through the payslips.
  { first: 'Martina', last: 'Riva', gender: 'F', departmentId: 'engineering', role: t('Design intern', 'Tirocinante in progettazione'), contract: 'intern', startsOn: '2026-08-01', endsOn: '2027-07-31', birthDate: '2002-05-19', fee: { amount: 600, per: 'month', withholding: 0 },
    collaboration: { detail: t('extracurricular', 'extracurricolare'), month: 'in-payroll', monthNote: t('November payslip', 'cedolino di novembre'), threshold: { used: 4, of: 12, unit: 'months' }, risk: 'low' } },
]

// Trattoria Sette Archi: 14 people, kitchen and dining room, 5 of them on call.
const setteArchiCast: PersonSpec[] = [
  { first: 'Matteo', last: 'Rinaldi', gender: 'M', departmentId: 'kitchen', role: t('Head chef', 'Chef'), level: '1', aboveMinimum: 250, startsOn: '2016-03-01', managerId: 'sette-archi-rosa-gualandi' },
  { first: 'Anna', last: 'Zanetti', gender: 'F', departmentId: 'kitchen', role: t('Sous-chef', 'Sous-chef'), level: '3' },
  { first: 'Pietro', last: 'Galli', gender: 'M', departmentId: 'kitchen', role: t('Cook', 'Cuoco'), level: '4' },
  { first: 'Sofia', last: 'Monti', gender: 'F', departmentId: 'kitchen', role: t('Pastry cook', 'Pasticcera'), level: '4', partTime: 0.7 },
  { first: 'Lucia', last: 'Bertelli', gender: 'F', departmentId: 'kitchen', role: t('Kitchen assistant', 'Aiuto cuoca'), level: '5', partTime: 0.75 },
  { first: 'Kevin', last: 'Osei', gender: 'M', departmentId: 'kitchen', role: t('Dishwasher', 'Lavapiatti'), level: '6', partTime: 0.8, birthPlace: 'Accra' },
  { first: 'Laura', last: 'Venturi', gender: 'F', departmentId: 'dining', role: t('Dining room manager', 'Responsabile di sala'), level: '2', aboveMinimum: 150, managerId: 'sette-archi-rosa-gualandi' },
  { first: 'Giada', last: 'Rossi', gender: 'F', departmentId: 'dining', role: t('Waitress', 'Cameriera'), level: '4', partTime: 0.8 },
  { first: 'Samuele', last: 'Neri', gender: 'M', departmentId: 'dining', role: t('Barman', 'Barman'), level: '4' },
  { first: 'Nicola', last: 'Fabbri', gender: 'M', departmentId: 'dining', role: t('Waiter, on call', 'Cameriere, a chiamata'), level: '5', contract: 'intermittent', onCall: 'without-obligation', birthDate: '2003-05-09' },
  { first: 'Elena', last: 'Ferraresi', gender: 'F', departmentId: 'dining', role: t('Waitress, on call', 'Cameriera, a chiamata'), level: '5', contract: 'intermittent', onCall: 'with-obligation', birthDate: '1969-02-17', birthPlace: 'Ferrara' },
  { first: 'Irene', last: 'Cavazza', gender: 'F', departmentId: 'dining', role: t('Waitress, on call', 'Cameriera, a chiamata'), level: '5', contract: 'intermittent', onCall: 'without-obligation', birthDate: '2004-10-30' },
  { first: 'Tommaso', last: 'Grandi', gender: 'M', departmentId: 'dining', role: t('Waiter, on call', 'Cameriere, a chiamata'), level: '5', contract: 'intermittent', onCall: 'without-obligation', birthDate: '2002-12-04' },
  { first: 'Marta', last: 'Pasini', gender: 'F', departmentId: 'dining', role: t('Waitress, on call', 'Cameriera, a chiamata'), level: '5', contract: 'intermittent', onCall: 'without-obligation', birthDate: '2005-07-22' },
]

// Gruppo Altea's named people; the rest of its 620 are filled in by department.
const alteaCast: PersonSpec[] = [
  { first: 'Federico', last: 'Gallo', gender: 'M', departmentId: 'logistics-admin', role: t('General manager', 'Direttore generale'), contract: 'executive', level: 'DIR', monthlyPay: 11800, managerId: undefined },
  { first: 'Laura', last: 'Vigna', gender: 'F', departmentId: 'warehouse-north', role: t('Head of operations', 'Responsabile operazioni'), level: 'Q', aboveMinimum: 900, managerId: 'altea-federico-gallo' },
  { first: 'Roberto', last: 'Bosio', gender: 'M', departmentId: 'warehouse-north', role: t('Warehouse manager', 'Responsabile di magazzino'), level: '1', managerId: 'altea-laura-vigna' },
  { first: 'Anna', last: 'Merlo', gender: 'F', departmentId: 'warehouse-south', role: t('Warehouse manager', 'Responsabile di magazzino'), level: '1', managerId: 'altea-laura-vigna' },
  { first: 'Carlo', last: 'Pent', gender: 'M', departmentId: 'warehouse-novara-asti', role: t('Warehouse manager', 'Responsabile di magazzino'), level: '1', managerId: 'altea-laura-vigna' },
  { first: 'Elisa', last: 'Testa', gender: 'F', departmentId: 'transport', role: t('Head of transport', 'Responsabile trasporti'), level: '2', managerId: 'altea-federico-gallo' },
  { first: 'Giada', last: 'Sola', gender: 'F', departmentId: 'logistics-admin', role: t('Head of administration', 'Responsabile amministrazione'), level: '1', managerId: 'altea-federico-gallo' },
  { first: 'Piero', last: 'Viale', gender: 'M', departmentId: 'logistics-hr', role: t('HR director', 'Direttore del personale'), level: 'Q', aboveMinimum: 700, managerId: 'altea-federico-gallo' },
  { first: 'Andrea', last: 'Bettoni', gender: 'M', departmentId: 'warehouse-north', role: t('Warehouse worker, workers’ safety representative', 'Magazziniere, RLS'), level: '4' },
  { first: 'Marta', last: 'Ferrero', gender: 'F', departmentId: 'customer-care', role: t('Head of customer care', 'Responsabile assistenza clienti'), level: 'I', managerId: 'altea-federico-gallo' },
  { first: 'Stefano', last: 'Brivio', gender: 'M', departmentId: 'sales', role: t('Sales director', 'Direttore commerciale'), level: 'Q', aboveMinimum: 800, managerId: 'altea-federico-gallo' },
  { first: 'Luisa', last: 'Gili', gender: 'F', departmentId: 'services-admin', role: t('Head of administration and IT', 'Responsabile amministrazione e IT'), level: 'I', managerId: 'altea-federico-gallo' },
  { first: 'Davide', last: 'Sala', gender: 'M', departmentId: 'sites', role: t('Sites coordinator', 'Coordinatore dei cantieri'), level: 'II', managerId: 'altea-federico-gallo' },
  { first: 'Paolo', last: 'Vallone', gender: 'M', departmentId: 'facility-office', role: t('Head of coordination', 'Responsabile coordinamento'), level: 'I', managerId: 'altea-federico-gallo' },
]

/** How many people each department has, the named ones included; the rest are generated. */
const headcount: Record<CompanyId, Record<string, number>> = {
  lumen: { assembly: 14, machining: 11, quality: 5, warehouse: 6, offices: 6 },
  faro: { management: 1, projects: 2, development: 7, design: 3, engineering: 2, administration: 3 },
  'sette-archi': { kitchen: 6, dining: 8 },
  altea: { 'warehouse-north': 148, 'warehouse-south': 121, 'warehouse-novara-asti': 93, transport: 18, 'logistics-admin': 21, 'logistics-hr': 9, 'customer-care': 80, sales: 32, 'services-admin': 28, sites: 64, 'facility-office': 6 },
}

const firstNames = {
  F: ['Giulia', 'Francesca', 'Silvia', 'Valentina', 'Martina', 'Chiara', 'Elena', 'Sara', 'Roberta', 'Alessia', 'Monica', 'Federica', 'Ilaria', 'Michela', 'Cristina', 'Barbara', 'Simona', 'Daniela', 'Paola', 'Noemi', 'Aurora', 'Beatrice', 'Camilla', 'Greta', 'Irene', 'Lucia', 'Marta', 'Nadia', 'Rita', 'Viola', 'Fatima', 'Ioana', 'Elira'],
  M: ['Luca', 'Marco', 'Andrea', 'Matteo', 'Davide', 'Simone', 'Alessandro', 'Stefano', 'Paolo', 'Fabio', 'Roberto', 'Giovanni', 'Daniele', 'Massimo', 'Michele', 'Nicola', 'Riccardo', 'Lorenzo', 'Filippo', 'Gabriele', 'Emanuele', 'Claudio', 'Diego', 'Enrico', 'Federico', 'Giorgio', 'Ivan', 'Mattia', 'Pietro', 'Samuele', 'Youssef', 'Adrian', 'Ardit'],
}
const lastNames: Record<CompanyId, string[]> = {
  lumen: ['Carminati', 'Facchinetti', 'Rota', 'Zanoli', 'Bonacina', 'Cortinovis', 'Milesi', 'Gamba', 'Pozzoni', 'Arnoldi', 'Valoti', 'Pirola', 'Morotti', 'Signorelli', 'Bianchi', 'Esposito', 'Ravasio', 'Personeni'],
  faro: ['Brambilla', 'Fumagalli', 'Galimberti', 'Mauri', 'Sironi', 'Cattaneo', 'Ferrari', 'Conti'],
  'sette-archi': ['Bertocchi', 'Gherardi', 'Montanari', 'Righi'],
  altea: ['Rosso', 'Ferrero', 'Bruno', 'Bianco', 'Gili', 'Gallo', 'Ferraris', 'Rinaudo', 'Giordano', 'Garbero', 'Audisio', 'Bertola', 'Chiesa', 'Pautasso', 'Operti', 'Barbero', 'Gribaudo', 'Ghione', 'Lingua', 'Costa', 'Russo', 'Romano', 'Marino', 'Greco', 'Lombardi', 'Moretti', 'Popescu', 'Hoxha', 'El Amrani', 'Rossi', 'Fiore', 'Vitale', 'Caruso', 'Testa', 'Martini', 'Morra', 'Allasia', 'Bosco', 'Racca', 'Fantino'],
}

/** The role and level a generated person gets in a department. */
const departmentRoles: Record<string, { role: Text; level: string; share?: number }[]> = {
  assembly: [{ role: t('Fitter', 'Operaio montatore'), level: 'C2' }, { role: t('Fitter', 'Operaio montatore'), level: 'C1' }],
  machining: [{ role: t('Turner', 'Tornitore'), level: 'C2' }, { role: t('Miller', 'Fresatore'), level: 'C2' }, { role: t('CNC operator', 'Operatore CNC'), level: 'C3' }],
  quality: [{ role: t('Quality inspector', 'Addetto al controllo qualità'), level: 'C3' }, { role: t('Metrology technician', 'Tecnico di metrologia'), level: 'B1' }],
  warehouse: [{ role: t('Warehouse worker', 'Magazziniere'), level: 'C1' }, { role: t('Driver', 'Autista'), level: 'C2' }],
  offices: [{ role: t('Office clerk', 'Impiegato'), level: 'C3' }],
  development: [{ role: t('Developer', 'Sviluppatore'), level: 'III' }, { role: t('Developer', 'Sviluppatore'), level: 'IV' }],
  design: [{ role: t('Designer', 'Designer'), level: 'III' }],
  projects: [{ role: t('Project manager', 'Responsabile di progetto'), level: 'II' }],
  engineering: [{ role: t('Engineer', 'Ingegnere'), level: 'II' }],
  administration: [{ role: t('Administrative clerk', 'Impiegata amministrativa'), level: 'IV' }],
  'warehouse-north': [{ role: t('Warehouse worker', 'Magazziniere'), level: '5' }, { role: t('Forklift operator', 'Carrellista'), level: '4' }, { role: t('Picker', 'Addetto al picking'), level: '6' }, { role: t('Team leader', 'Capo squadra'), level: '3' }],
  'warehouse-south': [{ role: t('Warehouse worker', 'Magazziniere'), level: '5' }, { role: t('Forklift operator', 'Carrellista'), level: '4' }, { role: t('Picker', 'Addetto al picking'), level: '6' }, { role: t('Team leader', 'Capo squadra'), level: '3' }],
  'warehouse-novara-asti': [{ role: t('Warehouse worker', 'Magazziniere'), level: '5' }, { role: t('Forklift operator', 'Carrellista'), level: '4' }, { role: t('Picker', 'Addetto al picking'), level: '6' }],
  transport: [{ role: t('Driver', 'Autista'), level: '3S' }, { role: t('Transport planner', 'Pianificatore dei trasporti'), level: '3' }],
  'logistics-admin': [{ role: t('Administrative clerk', 'Impiegato amministrativo'), level: '4' }, { role: t('Accountant', 'Contabile'), level: '3' }],
  'logistics-hr': [{ role: t('HR specialist', 'Specialista HR'), level: '3' }],
  'customer-care': [{ role: t('Customer care agent', 'Operatore assistenza clienti'), level: 'IV' }, { role: t('Customer care agent', 'Operatore assistenza clienti'), level: 'V' }],
  sales: [{ role: t('Account manager', 'Commerciale'), level: 'III' }, { role: t('Sales assistant', 'Assistente commerciale'), level: 'IV' }],
  'services-admin': [{ role: t('Administrative clerk', 'Impiegato amministrativo'), level: 'IV' }, { role: t('IT technician', 'Tecnico IT'), level: 'III' }],
  sites: [{ role: t('Cleaning operator', 'Addetto alle pulizie'), level: 'VI' }, { role: t('Maintenance technician', 'Manutentore'), level: 'IV' }, { role: t('Site leader', 'Capo cantiere'), level: 'III' }],
  'facility-office': [{ role: t('Planner', 'Pianificatore'), level: 'III' }],
}

function generated(companyId: CompanyId, departmentId: string, index: number, taken: Set<string>): PersonSpec {
  const next = random(`generated:${companyId}:${departmentId}:${index}`)
  const gender: 'F' | 'M' = next() < (departmentId.startsWith('warehouse') || departmentId === 'assembly' || departmentId === 'machining' || departmentId === 'transport' ? 0.18 : 0.55) ? 'F' : 'M'
  let first = pick(firstNames[gender], next())
  let last = pick(lastNames[companyId], next())
  for (let tries = 0; taken.has(`${first} ${last}`) && tries < 40; tries += 1) {
    first = pick(firstNames[gender], next())
    last = pick(lastNames[companyId], next())
  }
  const id = taken.has(`${first} ${last}`) ? `${companyId}-${slug(`${first} ${last}`)}-${index}` : undefined
  taken.add(`${first} ${last}`)
  const options = departmentRoles[departmentId] ?? [{ role: t('Clerk', 'Impiegato'), level: 'C2' }]
  const choice = pick(options, next())
  const teams: ShiftTeam[] = ['A', 'B', 'C']
  const company = companyOf(companyId)
  const department = company.departments.find((one) => one.id === departmentId)!
  const fixedTerm = next() < (companyId === 'altea' ? 0.09 : 0.05)
  const startYear = 2006 + Math.floor(next() * 20)
  return {
    id,
    first,
    last,
    gender,
    departmentId,
    role: choice.role,
    level: choice.level,
    contract: fixedTerm ? 'fixed-term' : 'permanent',
    startsOn: fixedTerm ? `2026-${pad(2 + Math.floor(next() * 7))}-01` : `${startYear}-${pad(1 + Math.floor(next() * 12))}-${pad(1 + Math.floor(next() * 27))}`,
    endsOn: fixedTerm ? `2027-${pad(1 + Math.floor(next() * 9))}-${pad(1 + Math.floor(next() * 27))}` : undefined,
    team: department.workModel === 'rotating-shifts' ? pick(teams, next()) : undefined,
    partTime: departmentId === 'sites' || departmentId === 'customer-care' ? pick([1, 1, 0.75, 0.5], next()) : 1,
    remoteDays: companyId === 'altea' && (departmentId === 'sales' || departmentId === 'services-admin' || departmentId === 'logistics-hr') ? [pick([1, 3, 5], next())] : companyId === 'faro' ? [pick([2, 4, 5], next())] : undefined,
    mealVoucher: companyId === 'faro' || (companyId === 'altea' && !departmentId.startsWith('warehouse') && departmentId !== 'sites') ? 8 : undefined,
  }
}

function staff(companyId: CompanyId, cast: PersonSpec[]) {
  const taken = new Set(cast.map((spec) => `${spec.first} ${spec.last}`))
  const specs = [...cast]
  for (const [departmentId, count] of Object.entries(headcount[companyId])) {
    const named = cast.filter((spec) => spec.departmentId === departmentId && !isContractor(spec.contract) && spec.status !== 'starting').length
    for (let index = named; index < count; index += 1) specs.push(generated(companyId, departmentId, index, taken))
  }
  return specs.map((spec, index) => {
    if (companyId === 'faro' && spec.mealVoucher === undefined && !isContractor(spec.contract)) spec = { ...spec, mealVoucher: 8 }
    return person(companyId, spec, index)
  })
}

const workers: Worker[] = [
  ...staff('lumen', lumenCast),
  ...staff('faro', faroCast),
  ...staff('sette-archi', setteArchiCast),
  ...staff('altea', alteaCast),
]
const workerOf = (id: string) => workers.find((worker) => worker.id === id)
/** The people on the payroll in a month: employees who started by its end and hadn't left before it began. */
const onPayroll = (companyId: CompanyId, month: string) =>
  workers.filter(
    (worker) => worker.companyId === companyId && worker.kind === 'employee' && worker.startsOn <= lastOfMonth(month) && (!worker.endsOn || worker.endsOn >= `${month}-01`),
  )

/** The owners who decide but aren't on the payroll (a partner of a partnership). */
const owners: { id: string; companyId: CompanyId; first: string; last: string; role: Text }[] = [
  { id: 'sette-archi-rosa-gualandi', companyId: 'sette-archi', first: 'Rosa', last: 'Gualandi', role: t('Owner', 'Titolare') },
]

// --- Shifts and clock-ins ---------------------------------------------------------------------

type ShiftKind = 'morning' | 'afternoon' | 'night' | 'office' | 'day' | 'lunch' | 'dinner' | 'split' | 'early' | 'late'
/** When each shift starts and ends, and the unpaid break inside it. A split shift has two parts. */
const shiftTimes: Record<ShiftKind, { parts: [string, string][]; breakMinutes: number }> = {
  morning: { parts: [['06:00', '14:00']], breakMinutes: 0 },
  afternoon: { parts: [['14:00', '22:00']], breakMinutes: 0 },
  night: { parts: [['22:00', '06:00']], breakMinutes: 0 },
  office: { parts: [['08:30', '17:30']], breakMinutes: 60 },
  day: { parts: [['08:00', '17:00']], breakMinutes: 60 },
  lunch: { parts: [['11:30', '15:00']], breakMinutes: 0 },
  dinner: { parts: [['18:30', '23:30']], breakMinutes: 0 },
  split: { parts: [['11:30', '15:00'], ['18:30', '23:30']], breakMinutes: 0 },
  early: { parts: [['06:00', '14:00']], breakMinutes: 0 },
  late: { parts: [['14:00', '22:00']], breakMinutes: 0 },
}
const shiftMinutes = (kind: ShiftKind) =>
  shiftTimes[kind].parts.reduce((sum, [start, end]) => sum + ((toMinutes(end) - toMinutes(start) + 1440) % 1440 || 1440), 0) - shiftTimes[kind].breakMinutes

type ClockSource = 'badge' | 'app' | 'qr' | 'web' | 'kiosk' | 'gps'
type Punch = { at: string; direction: 'in' | 'out'; source: ClockSource }
type AbsenceKind = 'holiday' | 'rol' | 'sick' | 'unpaid-leave' | 'law-104' | 'parental' | 'marriage' | 'bereavement' | 'training' | 'business-trip'

/** One person's day: the shift planned, the clock-ins, what was worked, an absence, a day from home. */
type WorkDay = {
  workerId: string
  date: string
  shift: ShiftKind | null
  /** Clock-ins and outs; empty for a day off, an absence, or a day still to come. */
  punches: Punch[]
  workedMinutes: number
  overtimeMinutes: number
  nightMinutes: number
  absence?: { kind: AbsenceKind; minutes: number }
  remote?: boolean
  /** An anomaly the attendance agent found on this day. */
  anomalyId?: string
  /** A day after today: planned, not worked yet. */
  future?: boolean
}

/** Approved absences and other events that a day must show, by worker. */
type AbsenceSpan = { workerId: string; from: string; to: string; kind: AbsenceKind; hours?: number; note?: Text; protocol?: string }

const absenceSpans: AbsenceSpan[] = [
  { workerId: 'lumen-anna-cattaneo', from: '2026-11-18', to: '2026-11-20', kind: 'sick', protocol: '2026-INPS-4471-0920' },
  { workerId: 'lumen-giorgio-mazzoleni', from: '2026-11-23', to: '2026-11-27', kind: 'holiday' },
  { workerId: 'lumen-federica-moretti', from: '2026-11-13', to: '2026-11-13', kind: 'holiday' },
  { workerId: 'lumen-marco-riva', from: '2026-11-17', to: '2026-11-19', kind: 'business-trip', note: t('Trade fair in Stuttgart', 'Fiera di Stoccarda') },
  { workerId: 'lumen-marco-pagnoncelli', from: '2026-11-24', to: '2026-11-25', kind: 'business-trip', note: t('Acceptance test at a client in Brescia', 'Collaudo dal cliente a Brescia') },
  { workerId: 'lumen-ilaria-previtali', from: '2026-11-27', to: '2026-12-02', kind: 'sick', protocol: '2026-INPS-5120-1127' },
  { workerId: 'lumen-paolo-gatti', from: '2026-11-30', to: '2026-12-04', kind: 'holiday' },
  { workerId: 'lumen-sara-colombo', from: '2026-11-27', to: '2026-11-28', kind: 'training', note: t('High-risk safety training, 16 hours', 'Formazione rischio alto, 16 ore') },
  { workerId: 'faro-sara-villa', from: '2026-11-23', to: '2026-11-24', kind: 'holiday' },
  { workerId: 'faro-sara-villa', from: '2026-11-27', to: '2026-11-27', kind: 'holiday' },
  { workerId: 'faro-marco-ponti', from: '2026-11-26', to: '2026-11-26', kind: 'rol', hours: 2 },
]

/** The day kinds an anomaly can be. */
type AnomalyKind =
  | 'missing-out'
  | 'missing-in'
  | 'late-in'
  | 'unapproved-overtime'
  | 'no-clock-in'
  | 'uncalled-shift'
  | 'sick-without-certificate'
  | 'holiday-over-balance'
  | 'night-without-premium'
  | 'shift-swap'
/** Where an anomaly stands: open; with a person (a correction asked); in the inbox; closed. */
type AnomalyStatus = 'open' | 'with-person' | 'in-inbox' | 'closed'
type Anomaly = {
  id: string
  companyId: CompanyId
  workerId: string
  date: string
  /** The last day, for one that covers several. */
  to?: string
  kind: AnomalyKind
  /** What the attendance agent proposes, as a code and its amount (minutes, hours, a time). */
  proposal: { kind: 'set-out' | 'set-in' | 'pay-overtime' | 'hours-bank' | 'business-trip' | 'leave' | 'pay-and-ask-advisor' | 'certificate-read' | 'unpaid-leave' | 'night-premium' | 'confirm-swap'; value?: string | number }
  status: AnomalyStatus
  /** Who closed it or must decide: a worker id, or an agent. */
  closedBy?: { kind: 'person'; id: string } | { kind: 'agent'; agent: AgentId }
  waitingFor?: string
  confidence: number
  /** The verification agent disagrees, and what it proposes instead. */
  verification?: 'agrees' | { disagrees: Anomaly['proposal'] }
  /** Minutes: late, missing, extra. */
  minutes?: number
  foundAt: string
}

const anomalies: Anomaly[] = [
  // Officine Lumen, November: the eight the attendance agent found on the night of 28 November.
  { id: 'an-lumen-01', companyId: 'lumen', workerId: 'lumen-davide-locatelli', date: '2026-11-12', kind: 'missing-out', proposal: { kind: 'set-out', value: '06:00' }, status: 'closed', closedBy: { kind: 'person', id: 'lumen-davide-locatelli' }, confidence: 0.96, verification: 'agrees', foundAt: '2026-11-29T02:14:00+01:00' },
  { id: 'an-lumen-02', companyId: 'lumen', workerId: 'lumen-elisa-brembilla', date: '2026-11-24', kind: 'unapproved-overtime', proposal: { kind: 'pay-overtime', value: 120 }, status: 'in-inbox', confidence: 0.74, verification: { disagrees: { kind: 'hours-bank', value: 120 } }, minutes: 122, foundAt: '2026-11-29T02:14:00+01:00' },
  { id: 'an-lumen-03', companyId: 'lumen', workerId: 'lumen-marco-riva', date: '2026-11-17', to: '2026-11-19', kind: 'no-clock-in', proposal: { kind: 'business-trip' }, status: 'closed', closedBy: { kind: 'agent', agent: 'attendance' }, confidence: 0.97, verification: 'agrees', foundAt: '2026-11-29T02:15:00+01:00' },
  { id: 'an-lumen-04', companyId: 'lumen', workerId: 'lumen-federica-moretti', date: '2026-11-09', kind: 'late-in', proposal: { kind: 'leave', value: 30 }, status: 'closed', closedBy: { kind: 'person', id: 'lumen-federica-moretti' }, confidence: 0.95, verification: 'agrees', minutes: 22, foundAt: '2026-11-29T02:15:00+01:00' },
  { id: 'an-lumen-05', companyId: 'lumen', workerId: 'lumen-mirko-bonfanti', date: '2026-11-21', kind: 'uncalled-shift', proposal: { kind: 'pay-and-ask-advisor', value: 360 }, status: 'in-inbox', confidence: 0.88, verification: 'agrees', minutes: 360, foundAt: '2026-11-29T02:16:00+01:00' },
  { id: 'an-lumen-06', companyId: 'lumen', workerId: 'lumen-anna-cattaneo', date: '2026-11-20', kind: 'sick-without-certificate', proposal: { kind: 'certificate-read', value: '2026-INPS-4471-0920' }, status: 'closed', closedBy: { kind: 'agent', agent: 'documents' }, confidence: 0.99, verification: 'agrees', foundAt: '2026-11-29T02:16:00+01:00' },
  { id: 'an-lumen-07', companyId: 'lumen', workerId: 'lumen-giorgio-mazzoleni', date: '2026-11-27', kind: 'holiday-over-balance', proposal: { kind: 'unpaid-leave', value: 240 }, status: 'with-person', waitingFor: 'lumen-chiara-rota', confidence: 0.93, verification: 'agrees', minutes: 240, foundAt: '2026-11-29T02:17:00+01:00' },
  { id: 'an-lumen-08', companyId: 'lumen', workerId: 'lumen-luca-pesenti', date: '2026-11-03', to: '2026-11-06', kind: 'night-without-premium', proposal: { kind: 'night-premium', value: 1920 }, status: 'closed', closedBy: { kind: 'agent', agent: 'attendance' }, confidence: 0.98, verification: 'agrees', foundAt: '2026-11-29T02:17:00+01:00' },
  // Officine Lumen, still open on the department page.
  { id: 'an-lumen-09', companyId: 'lumen', workerId: 'lumen-marco-gotti', date: '2026-11-27', kind: 'missing-out', proposal: { kind: 'set-out', value: '22:00' }, status: 'open', confidence: 0.94, verification: 'agrees', foundAt: '2026-11-29T02:18:00+01:00' },
  { id: 'an-lumen-10', companyId: 'lumen', workerId: 'lumen-roberto-belotti', date: '2026-11-26', kind: 'late-in', proposal: { kind: 'leave', value: 15 }, status: 'open', confidence: 0.91, verification: 'agrees', minutes: 19, foundAt: '2026-11-29T02:18:00+01:00' },
  // Studio Faro: an exit not recorded, closed by the agent; another waiting for Alice.
  { id: 'an-faro-01', companyId: 'faro', workerId: 'faro-alice-moretti', date: '2026-11-25', kind: 'missing-out', proposal: { kind: 'set-out', value: '17:45' }, status: 'with-person', waitingFor: 'faro-alice-moretti', confidence: 0.86, verification: 'agrees', foundAt: '2026-11-29T02:20:00+01:00' },
  { id: 'an-faro-02', companyId: 'faro', workerId: 'faro-davide-colombo', date: '2026-11-19', kind: 'missing-in', proposal: { kind: 'set-in', value: '09:20' }, status: 'closed', closedBy: { kind: 'agent', agent: 'attendance' }, confidence: 0.92, verification: 'agrees', foundAt: '2026-11-20T02:10:00+01:00' },
  // Trattoria Sette Archi.
  { id: 'an-sette-archi-01', companyId: 'sette-archi', workerId: 'sette-archi-samuele-neri', date: '2026-11-21', kind: 'unapproved-overtime', proposal: { kind: 'pay-overtime', value: 30 }, status: 'open', confidence: 0.9, verification: 'agrees', minutes: 35, foundAt: '2026-11-29T02:22:00+01:00' },
  { id: 'an-sette-archi-02', companyId: 'sette-archi', workerId: 'sette-archi-irene-cavazza', date: '2026-11-28', kind: 'uncalled-shift', proposal: { kind: 'pay-and-ask-advisor', value: 210 }, status: 'in-inbox', confidence: 0.84, verification: 'agrees', minutes: 210, foundAt: '2026-11-29T02:22:00+01:00' },
  { id: 'an-sette-archi-03', companyId: 'sette-archi', workerId: 'sette-archi-pietro-galli', date: '2026-11-17', kind: 'shift-swap', proposal: { kind: 'confirm-swap' }, status: 'closed', closedBy: { kind: 'person', id: 'sette-archi-laura-venturi' }, confidence: 0.95, verification: 'agrees', foundAt: '2026-11-18T02:05:00+01:00' },
]

const anomalyByDay = new Map(anomalies.map((anomaly) => [`${anomaly.workerId}|${anomaly.date}`, anomaly]))
const spansOf = new Map<string, AbsenceSpan[]>()
for (const span of absenceSpans) spansOf.set(span.workerId, [...(spansOf.get(span.workerId) ?? []), span])

/** Overtime hours a month for the people the November close names; others get a seeded amount. */
const overtimePlan: Record<string, Partial<Record<PayMonth, number>>> = {
  // Davide's November net is €63 lower than October's: fewer overtime hours (scenario 2).
  'lumen-davide-locatelli': { '2026-09': 12, '2026-10': 22.2, '2026-11': 8 },
  'lumen-luca-pesenti': { '2026-09': 6, '2026-10': 4, '2026-11': 12 },
  'lumen-anna-cattaneo': { '2026-09': 8, '2026-10': 6, '2026-11': 6 },
  'lumen-stefano-pozzi': { '2026-09': 9, '2026-10': 9, '2026-11': 10 },
  'lumen-marco-gotti': { '2026-11': 4 },
  'lumen-paolo-gatti': { '2026-11': 6 },
  'lumen-gianluca-zanchi': { '2026-11': 14 },
  'lumen-cristian-mazzola': { '2026-11': 3 },
  'lumen-elisa-brembilla': { '2026-11': 2 },
  'lumen-federica-moretti': { '2026-11': 0 },
  'lumen-giorgio-mazzoleni': { '2026-11': 0 },
  'lumen-marco-riva': { '2026-11': 0 },
}

/** The shift team works mornings, afternoons and nights in turn, a week each. */
function rotation(team: ShiftTeam, date: string, kinds: ShiftKind[]) {
  const offset = { A: 0, B: 1, C: 2 }[team]
  return kinds[(isoWeek(date) + offset) % kinds.length]!
}

/** The shift a person is planned on a day, or none (a day off). */
function plannedShift(worker: Worker, date: string): ShiftKind | null {
  if (worker.kind !== 'employee' || date < worker.startsOn || (worker.endsOn && date > worker.endsOn)) return null
  if (holidays.includes(date)) return null
  const day = weekday(date)
  const next = random(`plan:${worker.id}:${date}`)
  if (worker.companyId === 'sette-archi') {
    // Closed on Mondays; regular staff rest one more day; people on call work when called, mostly weekends.
    if (day === 1) return null
    if (worker.contract === 'intermittent') return [5, 6, 0].includes(day) && next() < 0.7 ? pick(['lunch', 'dinner', 'split'] as const, next()) : null
    const rest = 2 + (hash(worker.id) % 5)
    if (day === rest) return null
    if (worker.partTime < 1) return next() < 0.5 ? 'lunch' : 'dinner'
    return day === (rest + 2) % 7 ? (next() < 0.5 ? 'lunch' : 'dinner') : 'split'
  }
  if (day === 0 || day === 6) return null
  if (worker.contract === 'intermittent') return next() < 0.15 ? 'morning' : null
  if (worker.partTime < 1 && worker.companyId === 'altea' && day === 5) return null
  if (worker.team) return rotation(worker.team, date, worker.companyId === 'altea' ? ['early', 'late'] : ['morning', 'afternoon', 'night'])
  if (worker.companyId === 'lumen') return worker.departmentId === 'offices' ? 'office' : 'day'
  if (worker.departmentId === 'sites') return 'early'
  return 'office'
}

const sourceFor = (worker: Worker): ClockSource =>
  worker.companyId === 'lumen' ? (worker.departmentId === 'offices' ? 'web' : 'badge') : worker.companyId === 'sette-archi' ? 'qr' : worker.departmentId === 'sites' ? 'gps' : 'app'

const dayCache = new Map<string, WorkDay>()

/** One person's day, from the plan, the absences, the overtime of the month and the anomalies. */
function workDay(worker: Worker, date: string): WorkDay {
  const key = `${worker.id}|${date}`
  const cached = dayCache.get(key)
  if (cached) return cached
  const shift = plannedShift(worker, date)
  const span = spansOf.get(worker.id)?.find((one) => one.from <= date && one.to >= date)
  const anomaly = anomalyByDay.get(key)
  const future = date > today
  let day: WorkDay = { workerId: worker.id, date, shift, punches: [], workedMinutes: 0, overtimeMinutes: 0, nightMinutes: 0, future: future || undefined, anomalyId: anomaly?.id }
  const planned = shift ? Math.round(shiftMinutes(shift) * (worker.companyId === 'sette-archi' ? 1 : worker.partTime)) : 0
  if (shift && span) {
    const minutes = span.hours ? span.hours * 60 : planned
    day = { ...day, absence: { kind: span.kind, minutes } }
    if (span.hours) day = { ...day, workedMinutes: planned - minutes }
    if (!span.hours) return remember(key, day)
  } else if (shift && !future) {
    const seeded = seededAbsence(worker, date)
    if (seeded === 'holiday' || seeded === 'sick') return remember(key, { ...day, absence: { kind: seeded, minutes: planned } })
    if (seeded === 'rol') day = { ...day, absence: { kind: 'rol', minutes: 120 } }
  }
  if (!shift) return remember(key, day)
  const remote = worker.remoteDays?.includes(weekday(date)) && !span
  const worked = planned - (day.absence?.minutes ?? 0)
  const overtime = overtimeOn(worker, date)
  const night = shift === 'night' ? worked : 0
  day = { ...day, workedMinutes: worked + overtime, overtimeMinutes: overtime, nightMinutes: night, remote: remote || undefined }
  if (future) return remember(key, { ...day, workedMinutes: worked, overtimeMinutes: 0 })
  // The clock-ins: a few minutes early in, a few late out, the overtime after the end.
  const parts = shiftTimes[shift].parts
  const next = random(`punches:${key}`)
  const source = remote ? 'app' : sourceFor(worker)
  const flexible = worker.workModel === 'flexible-hours'
  const shiftIn = flexible ? toMinutes('08:30') + Math.floor(next() * 60) : 0
  parts.forEach(([start, end], index) => {
    const startAt = flexible ? shiftIn : toMinutes(start) - Math.floor(next() * 9)
    const length = flexible ? planned + 60 : ((toMinutes(end) - toMinutes(start) + 1440) % 1440 || 1440) * (index === 0 && worker.partTime < 1 && worker.companyId !== 'sette-archi' ? worker.partTime : 1)
    const endAt = startAt + length + Math.floor(next() * 7) + (index === parts.length - 1 ? overtime : 0)
    day.punches.push({ at: toTime(startAt), direction: 'in', source }, { at: toTime(endAt), direction: 'out', source })
  })
  if (anomaly) day = applyAnomaly(day, anomaly)
  return remember(key, day)
}

/** A seeded absence now and then: a day of holiday, sickness, or two hours of reduced time. Not for the people
 *  the November close names: their months are as the timesheet shows them. */
function seededAbsence(worker: Worker, date: string): 'holiday' | 'sick' | 'rol' | undefined {
  if (overtimePlan[worker.id]) return undefined
  const roll = random(`absence:${worker.id}:${date}`)()
  return roll < 0.025 ? 'holiday' : roll < 0.035 ? 'sick' : roll < 0.045 ? 'rol' : undefined
}

function remember(key: string, day: WorkDay) {
  dayCache.set(key, day)
  return day
}

function applyAnomaly(day: WorkDay, anomaly: Anomaly): WorkDay {
  const punches = [...day.punches]
  switch (anomaly.kind) {
    case 'missing-out':
      return { ...day, punches: punches.filter((punch, index) => !(punch.direction === 'out' && index === punches.length - 1)) }
    case 'missing-in':
      return { ...day, punches: punches.slice(1) }
    case 'late-in': {
      const first = punches[0]
      if (first && day.shift) punches[0] = { ...first, at: toTime(toMinutes(shiftTimes[day.shift].parts[0]![0]) + (anomaly.minutes ?? 0)) }
      return { ...day, punches, workedMinutes: day.workedMinutes - (anomaly.minutes ?? 0) }
    }
    case 'unapproved-overtime': {
      const last = punches[punches.length - 1]
      if (last) punches[punches.length - 1] = { ...last, at: toTime(toMinutes(last.at) + (anomaly.minutes ?? 0)) }
      return { ...day, punches, workedMinutes: day.workedMinutes + (anomaly.minutes ?? 0) }
    }
    case 'no-clock-in':
      return { ...day, punches: [] }
    default:
      return day
  }
}

const overtimeCache = new Map<string, Map<string, number>>()

/** Overtime minutes on a day: the month's hours, two at a time, spread over the days already worked. */
function overtimeOn(worker: Worker, date: string) {
  if (worker.kind !== 'employee' || worker.contract === 'executive' || worker.contract === 'intermittent') return 0
  const month = monthOf(date) as PayMonth
  const key = `${worker.id}|${month}`
  let schedule = overtimeCache.get(key)
  if (!schedule) {
    schedule = new Map()
    const hours = overtimeHours(worker, month)
    const days = datesBetween(`${month}-01`, lastOfMonth(month)).filter((one) => one <= today && plannedShift(worker, one) !== null && !['holiday', 'sick'].includes(seededAbsence(worker, one) ?? '') && !spansOf.get(worker.id)?.some((span) => span.from <= one && span.to >= one))
    const slots = Math.ceil(hours / 2)
    const spread = slots ? Math.max(1, Math.floor(days.length / slots)) : 1
    for (let slot = 0; slot < slots; slot += 1) {
      const day = days[Math.min(days.length - 1, slot * spread)]
      if (day) schedule.set(day, (schedule.get(day) ?? 0) + Math.min(2, hours - slot * 2) * 60)
    }
    overtimeCache.set(key, schedule)
  }
  return schedule.get(date) ?? 0
}

function overtimeHours(worker: Worker, month: PayMonth) {
  const planned = overtimePlan[worker.id]?.[month]
  if (planned !== undefined) return planned
  if (worker.kind !== 'employee' || worker.contract === 'executive' || worker.contract === 'intermittent' || worker.partTime < 1) return 0
  const next = random(`overtime:${worker.id}:${month}`)
  const shifts = worker.workModel === 'rotating-shifts' || worker.workModel === 'service-shifts'
  return next() < (shifts ? 0.7 : 0.25) ? Math.round(next() * (shifts ? 12 : 6)) : 0
}

/** A person's days between two dates. */
function workDays(worker: Worker, from: string, to: string) {
  return datesBetween(from < firstDay ? firstDay : from, to > lastDay ? lastDay : to).map((date) => workDay(worker, date))
}

/** A month's hours, as the timesheet adds them up. */
type MonthHours = { ordinary: number; overtime: number; night: number; holiday: number; sick: number; leave: number; remoteDays: number; workedDays: number }
function monthHours(worker: Worker, month: PayMonth): MonthHours {
  const days = workDays(worker, `${month}-01`, lastOfMonth(month))
  const sum = (pick: (day: WorkDay) => number) => Math.round(days.reduce((total, day) => total + pick(day), 0) / 6) / 10
  return {
    ordinary: sum((day) => day.workedMinutes - day.overtimeMinutes),
    overtime: sum((day) => day.overtimeMinutes),
    night: sum((day) => day.nightMinutes),
    holiday: sum((day) => (day.absence?.kind === 'holiday' ? day.absence.minutes : 0)),
    sick: sum((day) => (day.absence?.kind === 'sick' ? day.absence.minutes : 0)),
    leave: sum((day) => (day.absence && !['holiday', 'sick', 'business-trip', 'training'].includes(day.absence.kind) ? day.absence.minutes : 0)),
    remoteDays: days.filter((day) => day.remote).length,
    workedDays: days.filter((day) => day.workedMinutes > 0 || day.absence?.kind === 'business-trip' || day.absence?.kind === 'training').length,
  }
}

/** Shift swaps between colleagues, approved by the department head. */
/**
 * `withDate`: the colleague's day, when the two shifts are on different days; `waitingFor`: the colleague who hasn't
 * said yes yet (both agreed otherwise); `confidence`: the shifts agent's check of hours and rests.
 */
type ShiftSwap = { id: string; companyId: CompanyId; date: string; workerId: string; withId: string; from: ShiftKind; to: ShiftKind; status: 'approved' | 'pending'; approvedBy?: string; withDate?: string; waitingFor?: string; confidence?: number }
const shiftSwaps: ShiftSwap[] = [
  { id: 'swap-lumen-01', companyId: 'lumen', date: '2026-11-12', workerId: 'lumen-gianluca-zanchi', withId: 'lumen-luca-pesenti', from: 'afternoon', to: 'morning', status: 'approved', approvedBy: 'lumen-fabio-cortesi' },
  { id: 'swap-lumen-02', companyId: 'lumen', date: '2026-11-17', workerId: 'lumen-stefano-pozzi', withId: 'lumen-marco-gotti', from: 'morning', to: 'night', status: 'approved', approvedBy: 'lumen-sergio-valli' },
  { id: 'swap-sette-archi-01', companyId: 'sette-archi', date: '2026-12-01', workerId: 'sette-archi-anna-zanetti', withId: 'sette-archi-pietro-galli', from: 'lunch', to: 'dinner', status: 'pending', confidence: 0.95 },
  { id: 'swap-sette-archi-02', companyId: 'sette-archi', date: '2026-12-01', withDate: '2026-12-02', workerId: 'sette-archi-lucia-bertelli', withId: 'sette-archi-nicola-fabbri', from: 'dinner', to: 'dinner', status: 'pending', waitingFor: 'sette-archi-nicola-fabbri', confidence: 0.92 },
]

/** Calls of people on call for the week the trattoria is planning, and their availability. */
type Availability = { workerId: string; date: string; slots: ('lunch' | 'dinner')[] }
const availability: Availability[] = [
  ...['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((date) => ({ workerId: 'sette-archi-nicola-fabbri', date, slots: ['dinner', ...(date >= '2026-12-03' ? (['lunch'] as const) : [])] as ('lunch' | 'dinner')[] })),
  ...['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05'].map((date) => ({ workerId: 'sette-archi-elena-ferraresi', date, slots: ['lunch'] as ('lunch' | 'dinner')[] })),
  ...['2026-12-04', '2026-12-05', '2026-12-06'].map((date) => ({ workerId: 'sette-archi-irene-cavazza', date, slots: (date === '2026-12-06' ? ['dinner'] : ['lunch']) as ('lunch' | 'dinner')[] })),
  ...['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map((date) => ({ workerId: 'sette-archi-tommaso-grandi', date, slots: (date === '2026-12-06' ? ['lunch'] : ['dinner']) as ('lunch' | 'dinner')[] })),
]

// --- Leave requests ---------------------------------------------------------------------------

type LeaveRequest = {
  id: string
  companyId: CompanyId
  workerId: string
  kind: 'holiday' | 'rol' | 'hours-bank' | 'unpaid-leave' | 'law-104' | 'parental'
  from: string
  to: string
  hours: number
  requestedOn: string
  status: 'pending' | 'approved' | 'rejected'
  decidedBy?: string
  /** The balance the person has left once it's approved. */
  balanceAfter?: number
  /** How sure the attendance agent is of its check, for one still to decide. */
  confidence?: number
  /** The reason is the person's own: colleagues read Absent, the department's head sees it. */
  reserved?: boolean
}

const leaveRequests: LeaveRequest[] = [
  { id: 'leave-lumen-01', companyId: 'lumen', workerId: 'lumen-davide-locatelli', kind: 'holiday', from: '2026-12-21', to: '2026-12-23', hours: 24, requestedOn: '2026-11-26', status: 'pending', balanceAfter: 48, confidence: 0.95 },
  { id: 'leave-lumen-02', companyId: 'lumen', workerId: 'lumen-paolo-gatti', kind: 'holiday', from: '2026-11-30', to: '2026-12-04', hours: 40, requestedOn: '2026-11-06', status: 'approved', decidedBy: 'lumen-sergio-valli', balanceAfter: 8 },
  { id: 'leave-lumen-03', companyId: 'lumen', workerId: 'lumen-anna-cattaneo', kind: 'rol', from: '2026-12-07', to: '2026-12-07', hours: 8, requestedOn: '2026-11-27', status: 'pending', balanceAfter: 36 },
  { id: 'leave-lumen-04', companyId: 'lumen', workerId: 'lumen-giorgio-mazzoleni', kind: 'holiday', from: '2026-11-23', to: '2026-11-27', hours: 40, requestedOn: '2026-11-02', status: 'approved', decidedBy: 'lumen-ivan-bonomi', balanceAfter: -4 },
  { id: 'leave-lumen-05', companyId: 'lumen', workerId: 'lumen-elisa-brembilla', kind: 'holiday', from: '2026-12-28', to: '2026-12-31', hours: 32, requestedOn: '2026-11-25', status: 'pending', balanceAfter: 40 },
  // December in Assembly (artboard R6): what the department's head already approved, and two more to decide.
  { id: 'leave-lumen-06', companyId: 'lumen', workerId: 'lumen-sergio-valli', kind: 'rol', from: '2026-12-09', to: '2026-12-09', hours: 8, requestedOn: '2026-11-18', status: 'approved', decidedBy: 'lumen-andrea-ferri', balanceAfter: 24 },
  { id: 'leave-lumen-07', companyId: 'lumen', workerId: 'lumen-stefano-pozzi', kind: 'holiday', from: '2026-12-14', to: '2026-12-16', hours: 24, requestedOn: '2026-11-12', status: 'approved', decidedBy: 'lumen-sergio-valli', balanceAfter: 32 },
  { id: 'leave-lumen-08', companyId: 'lumen', workerId: 'lumen-marco-gotti', kind: 'holiday', from: '2026-12-10', to: '2026-12-11', hours: 16, requestedOn: '2026-11-16', status: 'approved', decidedBy: 'lumen-sergio-valli', balanceAfter: 48 },
  { id: 'leave-lumen-09', companyId: 'lumen', workerId: 'lumen-cristian-mazzola', kind: 'rol', from: '2026-12-17', to: '2026-12-17', hours: 8, requestedOn: '2026-11-19', status: 'approved', decidedBy: 'lumen-sergio-valli', balanceAfter: 20 },
  { id: 'leave-lumen-10', companyId: 'lumen', workerId: 'lumen-roberto-belotti', kind: 'holiday', from: '2026-12-09', to: '2026-12-11', hours: 24, requestedOn: '2026-11-27', status: 'pending', balanceAfter: 88, confidence: 0.88 },
  { id: 'leave-lumen-11', companyId: 'lumen', workerId: 'lumen-tommaso-bonetti', kind: 'rol', from: '2026-12-11', to: '2026-12-11', hours: 4, requestedOn: '2026-11-28', status: 'pending', balanceAfter: 38, confidence: 0.97, reserved: true },
  { id: 'leave-faro-01', companyId: 'faro', workerId: 'faro-sara-villa', kind: 'holiday', from: '2026-11-23', to: '2026-11-27', hours: 24, requestedOn: '2026-10-30', status: 'approved', decidedBy: 'faro-tommaso-bassi' },
  { id: 'leave-faro-02', companyId: 'faro', workerId: 'faro-tommaso-bassi', kind: 'holiday', from: '2026-12-24', to: '2027-01-06', hours: 56, requestedOn: '2026-11-20', status: 'pending' },
  { id: 'leave-faro-03', companyId: 'faro', workerId: 'faro-marco-ponti', kind: 'rol', from: '2026-11-26', to: '2026-11-26', hours: 2, requestedOn: '2026-11-24', status: 'approved', decidedBy: 'faro-giulia-negri' },
  { id: 'leave-sette-archi-01', companyId: 'sette-archi', workerId: 'sette-archi-giada-rossi', kind: 'holiday', from: '2026-12-08', to: '2026-12-09', hours: 13, requestedOn: '2026-11-27', status: 'pending' },
  { id: 'leave-altea-01', companyId: 'altea', workerId: 'altea-andrea-bettoni', kind: 'holiday', from: '2026-12-22', to: '2026-12-24', hours: 23.4, requestedOn: '2026-11-23', status: 'pending' },
]

// --- Payroll ----------------------------------------------------------------------------------

type PayLine =
  | 'base'
  | 'above-minimum'
  | 'executive-pay'
  | 'overtime'
  | 'night'
  | 'standby'
  | 'hourly'
  | 'attendance-bonus'
  | 'transport-allowance'
  | 'thirteenth-accrued'
  | 'unpaid-leave'
/** One line of a payslip: what, how many hours at what rate, the amount. */
type PayslipLine = { code: PayLine; hours?: number; rate?: number; amount: number }
type ExtraDeduction = { code: 'salary-assignment' | 'garnishment' | 'advance'; creditor: string; amount: number; instalment?: string }

type Payslip = {
  id: string
  workerId: string
  companyId: CompanyId
  entityId: string
  month: PayMonth
  ccnl: CcnlId
  level: string
  hours: MonthHours
  earnings: PayslipLine[]
  gross: number
  /** INPS on the employee, 9.19% (5.84% for an apprentice), 1% more above the month's band. */
  inps: number
  taxable: number
  /** IRPEF before and after the employee deduction and the wedge cut. */
  grossTax: number
  deduction: number
  wedge: { kind: 'exempt-sum' | 'extra-deduction' | 'none'; amount: number }
  integrative: number
  irpef: number
  /** 15% instead of IRPEF on night and shift premiums, up to €1,500 a year. */
  substituteTax: number
  regionalSurtax: number
  municipalSurtax: number
  extraDeductions: ExtraDeduction[]
  net: number
  /** Accrued this month: severance (TFR), the employer's contributions and insurance, the cost of the month. */
  tfr: number
  employerInps: number
  inail: number
  employerCost: number
  mealVouchers?: { count: number; value: number }
  /** A last payslip pays the accrued thirteenth; the severance (TFR), taxed on its own, is paid apart. */
  final?: { severance: number; severanceTax: number }
}

const surtaxBrackets: Record<Company['region'], [number, number][]> = {
  lombardia: [[15000, 0.0123], [28000, 0.0158], [50000, 0.0172], [Infinity, 0.0173]],
  'emilia-romagna': [[15000, 0.0133], [28000, 0.0193], [50000, 0.0203], [Infinity, 0.0227]],
  piemonte: [[15000, 0.0162], [28000, 0.0213], [50000, 0.0275], [Infinity, 0.0333]],
}
/** Municipal surtax: Bergamo, Milano, Bologna and Torino all at 0.8%. */
const municipalRate = 0.008

function bracketTax(income: number, brackets: [number, number][]) {
  let tax = 0
  let below = 0
  for (const [limit, rate] of brackets) {
    if (income <= below) break
    tax += (Math.min(income, limit) - below) * rate
    below = limit
  }
  return tax
}
const irpefBrackets: [number, number][] = [[28000, 0.23], [50000, 0.33], [Infinity, 0.43]]

/** The employee deduction for a year's income (art. 13 TUIR). */
function employeeDeduction(income: number) {
  if (income <= 15000) return 1955
  if (income <= 28000) return 1910 + (1190 * (28000 - income)) / 13000
  if (income <= 50000) return (1910 * (50000 - income)) / 22000
  return 0
}

/** Extra lines some people have on every payslip, and deductions taken for third parties. */
const recurring: Record<string, { code: PayLine; amount: number }[]> = {
  'lumen-luca-pesenti': [{ code: 'attendance-bonus', amount: 60 }, { code: 'transport-allowance', amount: 21.52 }],
}
const extraDeductionsOf: Record<string, (month: PayMonth) => ExtraDeduction[]> = {
  'lumen-marco-riva': (month) => [{ code: 'salary-assignment', creditor: 'Fides Finanziaria', amount: 287, instalment: `${32 + payMonths.indexOf(month)}/120` }],
  'lumen-paolo-gatti': (month) => (month === '2026-09' ? [] : [{ code: 'garnishment', creditor: 'Tribunale di Bergamo', amount: month === '2026-10' ? 309.8 : 312.4 }]),
  'lumen-davide-beretta': (month) => [{ code: 'advance', creditor: 'Officine Lumen', amount: 150, instalment: `${2 + payMonths.indexOf(month)}/10` }],
}

function levelIn(worker: Worker, month: PayMonth) {
  if (worker.levelBefore && `${month}-01` <= worker.levelBefore.until) return worker.levelBefore.level
  return worker.level ?? ''
}
function partTimeIn(worker: Worker, month: PayMonth) {
  if (worker.partTimeFrom && `${month}-01` < worker.partTimeFrom) return 1
  return worker.partTime
}

/** A month's payslip: the short calculation described at the top of the file. */
function payslipOf(worker: Worker, month: PayMonth): Payslip | undefined {
  if (worker.kind !== 'employee' || !worker.ccnl) return undefined
  if (worker.startsOn > lastOfMonth(month) || (worker.endsOn && worker.endsOn < `${month}-01`)) return undefined
  const company = companyOf(worker.companyId)
  const entity = company.entities.find((one) => one.id === worker.entityId)!
  const agreement = ccnls[worker.ccnl]
  const level = levelIn(worker, month)
  const partTime = partTimeIn(worker, month)
  const hours = monthHours(worker, month)
  const earnings: PayslipLine[] = []
  let monthly = 0
  if (worker.contract === 'executive') {
    monthly = worker.monthlyPay ?? 0
    earnings.push({ code: 'executive-pay', amount: monthly })
  } else if (worker.contract === 'intermittent') {
    // Paid by the hour, with the accrued thirteenth and fourteenth inside the rate.
    const rate = cents(((agreement.levels[level] ?? 0) / agreement.divisor) * (agreement.months / 12))
    const worked = hours.ordinary
    earnings.push({ code: 'hourly', hours: worked, rate, amount: cents(worked * rate) })
    if (worker.onCall === 'with-obligation') earnings.push({ code: 'standby', amount: cents((agreement.levels[level] ?? 0) * 0.2) })
    monthly = cents(worked * rate)
  } else {
    const minimum = cents((agreement.levels[level] ?? 0) * partTime)
    earnings.push({ code: 'base', amount: minimum })
    if (worker.aboveMinimum) earnings.push({ code: 'above-minimum', amount: cents(worker.aboveMinimum * partTime) })
    monthly = minimum + worker.aboveMinimum * partTime
  }
  const hourly = (agreement.levels[level] ?? monthly) / agreement.divisor + worker.aboveMinimum / agreement.divisor
  if (hours.overtime > 0) {
    const firstHours = Math.min(hours.overtime, agreement.overtime.firstHours * 10)
    const rate = cents(hourly * (1 + agreement.overtime.first))
    earnings.push({ code: 'overtime', hours: hours.overtime, rate, amount: cents(firstHours * rate + (hours.overtime - firstHours) * hourly * (1 + agreement.overtime.after)) })
  }
  const nightPremium = hours.night > 0 ? cents(hours.night * hourly * agreement.night) : 0
  if (nightPremium) earnings.push({ code: 'night', hours: hours.night, rate: cents(hourly * agreement.night), amount: nightPremium })
  for (const extra of recurring[worker.id] ?? []) earnings.push({ code: extra.code, amount: extra.amount })
  const unpaid = worker.id === 'lumen-giorgio-mazzoleni' && month === '2026-11' ? cents(4 * hourly) : 0
  if (unpaid) earnings.push({ code: 'unpaid-leave', hours: 4, rate: cents(hourly), amount: -unpaid })
  const leaving = worker.endsOn && monthOf(worker.endsOn) === month && worker.status === 'leaving'
  if (leaving) earnings.push({ code: 'thirteenth-accrued', amount: cents((monthly * 11) / 12) })
  const gross = cents(earnings.reduce((sum, line) => sum + line.amount, 0))
  const band = 4685
  const inpsRate = worker.contract === 'apprenticeship' ? 0.0584 : 0.0919
  const inps = cents(gross * inpsRate + Math.max(0, gross - band) * 0.01)
  const taxable = cents(gross - inps)
  // The year's income the deductions look at: this month's pay over the agreement's payments.
  const yearly = (taxable - (leaving ? (monthly * 11) / 12 : 0)) * agreement.months
  const lowIncome = yearly <= 40000
  const substituteTax = lowIncome ? cents(nightPremium * 0.15) : 0
  const irpefBase = lowIncome ? taxable - nightPremium * (1 - inpsRate) : taxable
  const grossTax = cents(bracketTax(irpefBase * 12, irpefBrackets) / 12)
  const deduction = cents(Math.min(grossTax, employeeDeduction(yearly) / 12))
  let wedge: Payslip['wedge'] = { kind: 'none', amount: 0 }
  if (yearly <= 20000) wedge = { kind: 'exempt-sum', amount: cents(gross * (yearly <= 8500 ? 0.071 : yearly <= 15000 ? 0.053 : 0.048)) }
  else if (yearly <= 32000) wedge = { kind: 'extra-deduction', amount: cents(1000 / 12) }
  else if (yearly <= 40000) wedge = { kind: 'extra-deduction', amount: cents((1000 * (40000 - yearly)) / 8000 / 12) }
  const afterDeductions = Math.max(0, grossTax - deduction - (wedge.kind === 'extra-deduction' ? wedge.amount : 0))
  const integrative = yearly <= 15000 && grossTax > deduction - 75 / 12 ? 100 : 0
  const irpef = cents(afterDeductions)
  // Last year's surtaxes, withheld in instalments that end with the November payslip.
  const regionalSurtax = cents(bracketTax(yearly, surtaxBrackets[company.region]) / 11)
  const municipalSurtax = cents((yearly * municipalRate) / 11 + (yearly * municipalRate * 0.3) / 9)
  const extraDeductions = extraDeductionsOf[worker.id]?.(month) ?? []
  const tfr = cents((monthly * agreement.months) / 12 / 13.5 - gross * 0.005)
  let final: Payslip['final']
  if (leaving) {
    const severance = cents(worker.balances.tfr + tfr)
    final = { severance, severanceTax: cents(severance * 0.23) }
  }
  const net = cents(
    gross - inps - irpef - substituteTax - regionalSurtax - municipalSurtax + (wedge.kind === 'exempt-sum' ? wedge.amount : 0) + integrative - extraDeductions.reduce((sum, one) => sum + one.amount, 0),
  )
  const employerInps = cents(gross * entity.employerRate)
  const inail = cents(gross * entity.inailRate)
  const mealCount = worker.mealVoucher ? hours.workedDays - hours.remoteDays : 0
  return {
    id: `slip-${worker.id}-${month}`,
    workerId: worker.id,
    companyId: worker.companyId,
    entityId: worker.entityId,
    month,
    ccnl: worker.ccnl,
    level,
    hours,
    earnings,
    gross,
    inps,
    taxable,
    grossTax,
    deduction,
    wedge,
    integrative,
    irpef,
    substituteTax,
    regionalSurtax,
    municipalSurtax,
    extraDeductions,
    net,
    tfr,
    employerInps,
    inail,
    employerCost: cents(gross + employerInps + inail + tfr),
    mealVouchers: worker.mealVoucher && mealCount > 0 ? { count: mealCount, value: worker.mealVoucher } : undefined,
    final,
  }
}

/** Where a month's payroll stands, company by company. */
type PayrollStatus = 'paid' | 'approved' | 'prepared'
const payrollStatus: Record<CompanyId, Record<PayMonth, PayrollStatus>> = {
  lumen: { '2026-09': 'paid', '2026-10': 'paid', '2026-11': 'prepared' },
  faro: { '2026-09': 'paid', '2026-10': 'paid', '2026-11': 'paid' },
  'sette-archi': { '2026-09': 'paid', '2026-10': 'paid', '2026-11': 'prepared' },
  altea: { '2026-09': 'paid', '2026-10': 'paid', '2026-11': 'prepared' },
}

/** When the salaries of a month reach the bank. */
function payDate(companyId: CompanyId, month: PayMonth) {
  const { day, sameMonth } = companyOf(companyId).payDay
  const base = sameMonth ? month : monthOf(addDays(lastOfMonth(month), 1))
  return `${base}-${pad(day)}`
}

/** The F24 of a month's payroll, due on the 16th of the next: tax withheld, surtaxes and INPS. */
type F24 = {
  id: string
  companyId: CompanyId
  entityId: string
  month: PayMonth
  due: string
  lines: { section: 'tax' | 'inps' | 'regions' | 'municipalities'; code: string; amount: number }[]
  total: number
  status: 'paid' | 'ready'
}

/** A month's payroll for a company, or one of a group's companies: how many payslips and their totals. */
type PayrollRun = {
  id: string
  companyId: CompanyId
  entityId?: string
  month: PayMonth
  status: PayrollStatus
  payslips: number
  gross: number
  inps: number
  /** IRPEF, surtaxes and substitute taxes. */
  taxes: number
  net: number
  employerCost: number
  payDate: string
}

const payslipCache = new Map<string, Payslip[]>()
/** Every payslip of a company's month, cached: a group's month is 620 payslips. */
function payslipsOf(companyId: CompanyId, month: PayMonth) {
  const key = `${companyId}|${month}`
  let found = payslipCache.get(key)
  if (!found) {
    found = onPayroll(companyId, month)
      .map((worker) => payslipOf(worker, month))
      .filter((slip): slip is Payslip => slip !== undefined)
    payslipCache.set(key, found)
  }
  return found
}

const sumOf = (slips: Payslip[], value: (slip: Payslip) => number) => cents(slips.reduce((total, slip) => total + value(slip), 0))

function payrollRunOf(companyId: CompanyId, month: PayMonth, entityId?: string): PayrollRun {
  const slips = payslipsOf(companyId, month).filter((slip) => !entityId || slip.entityId === entityId)
  return {
    id: `run-${companyId}${entityId && entityId !== companyId ? `-${entityId}` : ''}-${month}`,
    companyId,
    entityId,
    month,
    status: payrollStatus[companyId][month],
    payslips: slips.length,
    gross: sumOf(slips, (slip) => slip.gross),
    inps: sumOf(slips, (slip) => slip.inps),
    taxes: sumOf(slips, (slip) => slip.irpef + slip.substituteTax + slip.regionalSurtax + slip.municipalSurtax),
    net: sumOf(slips, (slip) => slip.net),
    employerCost: sumOf(slips, (slip) => slip.employerCost),
    payDate: payDate(companyId, month),
  }
}

// --- Contractors' payments --------------------------------------------------------------------

type ContractorInvoice = { id: string; workerId: string; companyId: CompanyId; number: string; month: PayMonth; amount: number; withholding: number; stampDuty: number; status: 'paid' | 'to-pay' | 'to-check'; note?: 'missing-stamp' | 'matches' | 'differs' }

/** The contractors' invoices of the three months. Only those with a VAT number of their own invoice here: the
 *  coordinated, the directors and the intern are paid with the payslips, an agency worker through the agency's
 *  invoice, an occasional worker with a receipt; the sales agents' commissions follow the sales. */
function contractorInvoices(): ContractorInvoice[] {
  const out: ContractorInvoice[] = []
  for (const worker of workers.filter((one) => (one.contract === 'vat-flat-rate' || one.contract === 'vat-ordinary') && one.fee)) {
    payMonths.forEach((month, index) => {
      if (worker.startsOn > lastOfMonth(month) || (worker.endsOn && worker.endsOn < `${month}-01`)) return
      const fee = worker.fee!
      const billed = fee.per === 'month' || fee.per === 'tranche' || (fee.per === 'service' && index > 0) || (fee.per === 'delivery' && month === '2026-11')
      if (!billed) return
      const flat = worker.contract === 'vat-flat-rate'
      const november = month === '2026-11'
      const missingStamp = november && worker.id === 'faro-laura-monti'
      // Irene Galli's second tranche carries «4 hours of review on 20/11», which the contract doesn't provide for.
      const extra = november && worker.id === 'faro-irene-galli' ? 190 : 0
      out.push({
        id: `inv-${worker.id}-${month}`,
        workerId: worker.id,
        companyId: worker.companyId,
        number: `${index + 38 + (hash(worker.id) % 20)}/2026`,
        month,
        amount: fee.amount + extra,
        withholding: cents(fee.amount * fee.withholding),
        stampDuty: flat && !missingStamp ? 2 : 0,
        status: november ? (missingStamp || extra ? 'to-check' : 'to-pay') : 'paid',
        note: missingStamp ? 'missing-stamp' : extra ? 'differs' : 'matches',
      })
    })
  }
  return out
}
const invoices = contractorInvoices()

/** The F24 of a month for one company of the group: tax withheld (1001), the substitute tax (1076), the
 *  surtaxes (3802, 3847–3848), the contractors' withholding (1040), the credits advanced to employees (1701)
 *  and INPS for employees and employer. */
function f24Of(companyId: CompanyId, month: PayMonth, entityId?: string): F24 {
  const slips = payslipsOf(companyId, month).filter((slip) => !entityId || slip.entityId === entityId)
  const withheld = invoices.filter((invoice) => invoice.companyId === companyId && invoice.month === month && (!entityId || entityId === companyId)).reduce((sum, invoice) => sum + invoice.withholding, 0)
  const all: F24['lines'] = [
    { section: 'tax', code: '1001', amount: sumOf(slips, (slip) => slip.irpef) },
    { section: 'tax', code: '1076', amount: sumOf(slips, (slip) => slip.substituteTax) },
    { section: 'tax', code: '1040', amount: cents(withheld) },
    { section: 'tax', code: '1701', amount: -sumOf(slips, (slip) => slip.integrative + (slip.wedge.kind === 'exempt-sum' ? slip.wedge.amount : 0)) },
    { section: 'regions', code: '3802', amount: sumOf(slips, (slip) => slip.regionalSurtax) },
    { section: 'municipalities', code: '3848', amount: sumOf(slips, (slip) => slip.municipalSurtax) },
    { section: 'inps', code: 'DM10', amount: sumOf(slips, (slip) => slip.inps + slip.employerInps) },
  ]
  const lines = all.filter((line) => line.amount !== 0)
  const due = `${monthOf(addDays(lastOfMonth(month), 1))}-16`
  return {
    id: `f24-${companyId}${entityId && entityId !== companyId ? `-${entityId}` : ''}-${month}`,
    companyId,
    entityId: entityId ?? companyOf(companyId).entities[0]!.id,
    month,
    due,
    lines,
    total: cents(lines.reduce((sum, line) => sum + line.amount, 0)),
    status: due <= today ? 'paid' : 'ready',
  }
}

// --- Hourly costs, projects and time ----------------------------------------------------------

/** A person's hourly cost for a month: real (from the payslip), standard (the role's), full (with overheads). Append-only. */
type HourlyCost = { id: string; workerId: string; month: PayMonth; real: number; standard: number; full: number; source: 'payslip' | 'import' | 'manual' }

type ContractKind = 'fixed-price' | 'time-and-materials' | 'milestones' | 'subscription' | 'internal-grant'
type ProjectStatus = 'at-risk' | 'loss' | 'on-track' | 'active' | 'grant'
type Project = {
  id: string
  companyId: CompanyId
  code: string
  name: string
  client: string
  contract: ContractKind
  /** The contract's value; a subscription's is a month. */
  value: number
  status: ProjectStatus
  managerId: string
  start: string
  end: string
  /** Hours budgeted, by role at the role's standard cost. */
  budget: { role: Text; hours: number; standardCost: number }[]
  /** Share of the work done, and the margins: as planned at the start, and as the agent estimates now. */
  progress: number
  marginPlanned: number
  marginEstimated?: number
  /** Share of the budgeted hours already used. */
  hoursUsed: number
  team: string[]
  milestones: { label: Text; amount: number; due: string; invoice: 'paid' | 'issued' | 'to-issue' }[]
  externalCosts: { label: Text; amount: number; supplier: string }[]
  grant?: { body: string; programme: Text; cup: string; personCap: Record<string, number>; reportDue: string }
}

const projects: Project[] = [
  {
    id: 'SF-031', companyId: 'faro', code: 'SF-031', name: 'Impianto Bianchi', client: 'Bianchi Impianti S.p.A.', contract: 'fixed-price', value: 186000, status: 'at-risk', managerId: 'faro-marco-ponti', start: '2026-05-04', end: '2027-01-29',
    budget: [{ role: t('Project manager', 'Responsabile di progetto'), hours: 160, standardCost: 48 }, { role: t('Senior development', 'Sviluppo senior'), hours: 900, standardCost: 42 }, { role: t('Development', 'Sviluppo'), hours: 760, standardCost: 34 }, { role: t('Engineering', 'Ingegneria'), hours: 420, standardCost: 45 }, { role: t('Testing', 'Test e collaudo'), hours: 160, standardCost: 31 }],
    progress: 0.55, marginPlanned: 0.22, marginEstimated: 0.09, hoursUsed: 0.7, team: ['faro-marco-ponti', 'faro-tommaso-bassi', 'faro-davide-colombo', 'faro-luca-bernasconi', 'faro-pietro-sala'],
    milestones: [{ label: t('Design approved', 'Progetto approvato'), amount: 37200, due: '2026-06-30', invoice: 'paid' }, { label: t('Line control software', 'Software di controllo della linea'), amount: 55800, due: '2026-10-30', invoice: 'issued' }, { label: t('Acceptance test', 'Collaudo'), amount: 55800, due: '2026-12-18', invoice: 'to-issue' }, { label: t('Go-live', 'Avvio in produzione'), amount: 37200, due: '2027-01-29', invoice: 'to-issue' }],
    externalCosts: [{ label: t('Sensors and gateways', 'Sensori e gateway'), amount: 14200, supplier: 'Elettro Brianza S.r.l.' }],
  },
  {
    id: 'SF-028', companyId: 'faro', code: 'SF-028', name: 'Portale clienti Molteni', client: 'Molteni Arredi S.r.l.', contract: 'time-and-materials', value: 92400, status: 'on-track', managerId: 'faro-marco-ponti', start: '2026-03-02', end: '2027-02-26',
    budget: [{ role: t('Project manager', 'Responsabile di progetto'), hours: 120, standardCost: 48 }, { role: t('Development', 'Sviluppo'), hours: 980, standardCost: 34 }, { role: t('Design', 'Design'), hours: 260, standardCost: 38 }],
    progress: 0.51, marginPlanned: 0.28, marginEstimated: 0.31, hoursUsed: 0.48, team: ['faro-marco-ponti', 'faro-alice-moretti', 'faro-marta-riva'],
    milestones: [{ label: t('Monthly time report', 'Rendiconto mensile delle ore'), amount: 7700, due: '2026-11-30', invoice: 'to-issue' }], externalCosts: [],
  },
  {
    id: 'SF-034', companyId: 'faro', code: 'SF-034', name: 'Configuratore 3D serramenti', client: 'Bormioli Serramenti S.r.l.', contract: 'milestones', value: 120000, status: 'on-track', managerId: 'faro-marco-ponti', start: '2026-07-06', end: '2027-04-30',
    budget: [{ role: t('Senior development', 'Sviluppo senior'), hours: 620, standardCost: 42 }, { role: t('Design', 'Design'), hours: 420, standardCost: 38 }, { role: t('Development', 'Sviluppo'), hours: 600, standardCost: 34 }],
    progress: 0.4, marginPlanned: 0.25, marginEstimated: 0.24, hoursUsed: 0.36, team: ['faro-tommaso-bassi', 'faro-chiara-fontana', 'faro-sara-villa', 'faro-irene-galli'],
    milestones: [{ label: t('Prototype', 'Prototipo'), amount: 36000, due: '2026-10-15', invoice: 'paid' }, { label: t('Beta', 'Versione beta'), amount: 48000, due: '2027-02-15', invoice: 'to-issue' }], externalCosts: [{ label: t('3D engine licence', 'Licenza del motore 3D'), amount: 6400, supplier: 'Vertice Software S.r.l.' }],
  },
  {
    id: 'SF-026', companyId: 'faro', code: 'SF-026', name: 'App ordini Fratelli Sala', client: 'Fratelli Sala S.n.c.', contract: 'fixed-price', value: 64000, status: 'on-track', managerId: 'faro-marco-ponti', start: '2026-04-13', end: '2026-12-18',
    budget: [{ role: t('Development', 'Sviluppo'), hours: 820, standardCost: 34 }, { role: t('Design', 'Design'), hours: 140, standardCost: 38 }],
    progress: 0.78, marginPlanned: 0.2, marginEstimated: 0.18, hoursUsed: 0.81, team: ['faro-davide-colombo', 'faro-omar-haddad', 'faro-marta-riva'],
    milestones: [{ label: t('Store release', 'Pubblicazione negli store'), amount: 25600, due: '2026-12-18', invoice: 'to-issue' }], externalCosts: [],
  },
  {
    id: 'SF-022', companyId: 'faro', code: 'SF-022', name: 'Sito e-commerce Corte Alta', client: 'Vigneti Corte Alta S.r.l.', contract: 'fixed-price', value: 38500, status: 'loss', managerId: 'faro-marco-ponti', start: '2026-02-16', end: '2026-12-11',
    budget: [{ role: t('Development', 'Sviluppo'), hours: 520, standardCost: 34 }, { role: t('Design', 'Design'), hours: 180, standardCost: 38 }],
    progress: 0.9, marginPlanned: 0.15, marginEstimated: -0.06, hoursUsed: 1.12, team: ['faro-alice-moretti', 'faro-chiara-fontana', 'faro-laura-monti'],
    milestones: [{ label: t('Shop online', 'Negozio online'), amount: 19250, due: '2026-12-11', invoice: 'to-issue' }], externalCosts: [{ label: t('Product photos', 'Foto dei prodotti'), amount: 2000, supplier: 'Sofia Barbieri' }],
  },
  {
    id: 'SF-029', companyId: 'faro', code: 'SF-029', name: 'Restyling del marchio Valsassina', client: 'Latteria Valsassina Soc. Coop.', contract: 'fixed-price', value: 22000, status: 'loss', managerId: 'faro-chiara-fontana', start: '2026-06-01', end: '2026-12-04',
    budget: [{ role: t('Design', 'Design'), hours: 380, standardCost: 38 }, { role: t('Copywriting', 'Testi'), hours: 60, standardCost: 30 }],
    progress: 0.85, marginPlanned: 0.18, marginEstimated: -0.11, hoursUsed: 1.28, team: ['faro-chiara-fontana', 'faro-marta-riva', 'faro-laura-monti'],
    milestones: [{ label: t('Brand book', 'Manuale del marchio'), amount: 11000, due: '2026-12-04', invoice: 'to-issue' }], externalCosts: [],
  },
  {
    id: 'SF-033', companyId: 'faro', code: 'SF-033', name: 'Intranet Studio Ferraris', client: 'Studio Legale Ferraris', contract: 'time-and-materials', value: 46000, status: 'on-track', managerId: 'faro-marco-ponti', start: '2026-09-14', end: '2027-03-31',
    budget: [{ role: t('Development', 'Sviluppo'), hours: 900, standardCost: 34 }, { role: t('Design', 'Design'), hours: 160, standardCost: 38 }],
    progress: 0.25, marginPlanned: 0.16, marginEstimated: 0.15, hoursUsed: 0.22, team: ['faro-sara-villa', 'faro-omar-haddad'],
    milestones: [{ label: t('Monthly time report', 'Rendiconto mensile delle ore'), amount: 5600, due: '2026-11-30', invoice: 'to-issue' }], externalCosts: [],
  },
  {
    id: 'SF-019', companyId: 'faro', code: 'SF-019', name: 'Manutenzione Ortofrutta Lario', client: 'Ortofrutta Lario S.r.l.', contract: 'subscription', value: 4800, status: 'active', managerId: 'faro-elena-rota', start: '2025-01-01', end: '2026-12-31',
    budget: [{ role: t('Development', 'Sviluppo'), hours: 60, standardCost: 34 }],
    progress: 0.92, marginPlanned: 0.27, marginEstimated: 0.27, hoursUsed: 0.9, team: ['faro-davide-colombo'],
    milestones: [{ label: t('November fee', 'Canone di novembre'), amount: 4800, due: '2026-11-30', invoice: 'issued' }], externalCosts: [],
  },
  {
    id: 'SF-035', companyId: 'faro', code: 'SF-035', name: 'Linea IoT manutenzione predittiva', client: 'Studio Faro', contract: 'internal-grant', value: 140000, status: 'grant', managerId: 'faro-luca-bernasconi', start: '2026-03-01', end: '2027-08-31',
    budget: [{ role: t('Engineering', 'Ingegneria'), hours: 900, standardCost: 45 }, { role: t('Senior development', 'Sviluppo senior'), hours: 600, standardCost: 42 }],
    progress: 0.38, marginPlanned: 0, hoursUsed: 0.41, team: ['faro-luca-bernasconi', 'faro-tommaso-bassi', 'faro-federico-zanetti'],
    milestones: [{ label: t('First progress report', 'Primo stato di avanzamento'), amount: 42000, due: '2026-12-31', invoice: 'to-issue' }], externalCosts: [{ label: t('Test bench', 'Banco di prova'), amount: 9800, supplier: 'Meccatronica Adda S.r.l.' }],
    grant: { body: 'Ministero delle Imprese e del Made in Italy', programme: t('PNRR · Research and development for small businesses', 'PNRR · Ricerca e sviluppo per le PMI'), cup: 'B53D26001230006', personCap: { 'faro-luca-bernasconi': 400, 'faro-tommaso-bassi': 300, 'faro-federico-zanetti': 160 }, reportDue: '2026-12-31' },
  },
  {
    id: 'OL-2611', companyId: 'lumen', code: 'OL-2611', name: 'Fiera di Stoccarda 2026', client: 'Officine Lumen', contract: 'internal-grant', value: 18000, status: 'active', managerId: 'lumen-marco-riva', start: '2026-09-01', end: '2026-11-30',
    budget: [{ role: t('Sales', 'Commerciale'), hours: 80, standardCost: 46 }], progress: 1, marginPlanned: 0, hoursUsed: 0.92, team: ['lumen-marco-riva'], milestones: [], externalCosts: [{ label: t('Stand and travel', 'Stand e trasferte'), amount: 11400, supplier: 'Messe Service GmbH' }],
  },
  {
    id: 'OL-2604', companyId: 'lumen', code: 'OL-2604', name: 'Linea di montaggio Hagen', client: 'Hagen Maschinenbau GmbH', contract: 'fixed-price', value: 248000, status: 'on-track', managerId: 'lumen-sergio-valli', start: '2026-06-01', end: '2027-02-26',
    budget: [{ role: t('Assembly', 'Montaggio'), hours: 2400, standardCost: 36 }, { role: t('Machining', 'Lavorazioni meccaniche'), hours: 1600, standardCost: 37 }, { role: t('Quality', 'Qualità'), hours: 300, standardCost: 40 }],
    progress: 0.46, marginPlanned: 0.19, marginEstimated: 0.17, hoursUsed: 0.49, team: ['lumen-sergio-valli', 'lumen-marco-pagnoncelli', 'lumen-davide-locatelli', 'lumen-luca-pesenti', 'lumen-elisa-brembilla'],
    milestones: [{ label: t('Acceptance at the factory', 'Collaudo in fabbrica'), amount: 99200, due: '2026-12-14', invoice: 'to-issue' }], externalCosts: [],
  },
  {
    id: 'GA-LOG-07', companyId: 'altea', code: 'GA-LOG-07', name: 'Hub Novara per Ortofresco', client: 'Ortofresco Distribuzione S.p.A.', contract: 'subscription', value: 186000, status: 'on-track', managerId: 'altea-carlo-pent', start: '2026-01-01', end: '2028-12-31',
    budget: [{ role: t('Warehouse', 'Magazzino'), hours: 14000, standardCost: 27 }], progress: 0.3, marginPlanned: 0.12, marginEstimated: 0.11, hoursUsed: 0.31, team: ['altea-carlo-pent'], milestones: [], externalCosts: [],
  },
]

/** The standard hourly cost of each role a project budgets, and a person's real cost from the payslips. */
function hourlyCostOf(worker: Worker, month: PayMonth): HourlyCost | undefined {
  const slip = payslipOf(worker, month)
  if (!slip) return undefined
  const yearHours = (ccnls[slip.ccnl].weeklyHours * 52 - ccnls[slip.ccnl].holidayHours - ccnls[slip.ccnl].rolHours - 64) * partTimeIn(worker, month)
  const ccnl = ccnls[slip.ccnl]
  const fixed = slip.gross - (slip.earnings.find((line) => line.code === 'overtime')?.amount ?? 0)
  const yearly = fixed * ccnl.months * (1 + (slip.employerInps + slip.inail) / slip.gross) + slip.tfr * 12
  const real = cents(yearly / yearHours)
  return { id: `cost-${worker.id}-${month}`, workerId: worker.id, month, real, standard: cents(Math.round(real / 2) * 2), full: cents(real * 1.18), source: 'payslip' }
}

/** A time entry on a project: append-only; a correction is a new entry that names the one it corrects. */
type TimeEntry = {
  id: string
  companyId: CompanyId
  projectId: string
  workerId: string
  /** The Monday of the week it covers. */
  week: string
  hours: number
  status: 'proposed' | 'confirmed' | 'approved' | 'locked'
  /** The agent proposed it from the calendar, commits and tickets. */
  proposedByAgent: boolean
  corrects?: string
  note?: Text
}

const mondays = datesBetween(firstDay, lastDay).filter((date) => weekday(date) === 1)

/** The project's weekly entries, spread so that the hours used match the project's share of its budget. */
function projectEntries(project: Project): TimeEntry[] {
  const budgetHours = project.budget.reduce((sum, line) => sum + line.hours, 0)
  const elapsedWeeks = Math.max(1, Math.round((Date.parse(today) - Date.parse(project.start)) / (7 * 86400000)))
  const inDataset = mondays.filter((monday) => monday >= project.start.slice(0, 10) || project.start < firstDay)
  const share = Math.min(1, inDataset.length / elapsedWeeks)
  const hours = budgetHours * project.hoursUsed * share
  const people = project.team.filter((id) => workerOf(id))
  if (!people.length || !inDataset.length) return []
  const perWeek = hours / inDataset.length / people.length
  const entries: TimeEntry[] = []
  inDataset.forEach((week, index) => {
    for (const workerId of people) {
      const next = random(`entry:${project.id}:${workerId}:${week}`)
      const value = Math.max(0, Math.round((perWeek * (0.8 + next() * 0.4)) * 2) / 2)
      const status = week >= '2026-11-23' ? 'proposed' : week >= '2026-11-02' ? 'approved' : 'locked'
      entries.push({ id: `te-${project.id}-${workerId}-${week}`, companyId: project.companyId, projectId: project.id, workerId, week, hours: value, status, proposedByAgent: week >= '2026-11-02' || index % 3 === 0 })
    }
  })
  // One correction, appended after the period was approved: the history keeps both rows.
  if (project.id === 'SF-031') {
    const corrected = entries.find((entry) => entry.workerId === 'faro-tommaso-bassi' && entry.week === '2026-11-09')
    if (corrected) entries.push({ ...corrected, id: `${corrected.id}-c1`, hours: corrected.hours + 4, status: 'approved', proposedByAgent: false, corrects: corrected.id, note: t('Four hours of the acceptance test were logged on the wrong project', 'Quattro ore di collaudo erano finite sulla commessa sbagliata') })
  }
  return entries
}

// --- Expenses ---------------------------------------------------------------------------------

type ExpenseCategory = 'hotel' | 'meal' | 'mileage' | 'train' | 'flight' | 'taxi' | 'parking' | 'fuel' | 'supplies' | 'tolls'
type ExpenseStatus = 'submitted' | 'in-inbox' | 'approved' | 'rejected' | 'reimbursed'
/** `nights`: a hotel's nights; `with`: who a meal was with (a client). */
type ExpenseLine = { category: ExpenseCategory; merchant: string; date: string; amount: number; vatRate: number; km?: number; nights?: number; with?: Text }
type Expense = {
  id: string
  companyId: CompanyId
  workerId: string
  title: Text
  submittedOn: string
  lines: ExpenseLine[]
  total: number
  projectId?: string
  status: ExpenseStatus
  /** The receipts the expenses agent read, and how sure it is. */
  receipts: number
  confidence: number
  /** Above the company's threshold a person approves; under the manager's, the manager. */
  approvers: string[]
  /** Paid with the salaries of a month. */
  reimbursedWith?: string
  /** Spent abroad: the foreign VAT is claimed back apart, not through the Italian return. */
  foreign?: boolean
  /** Outside the company's expense policy, as the expenses agent read it: why, and whether it was paid in cash (taxed in the payslip). */
  outOfPolicy?: { reason: Text; cash?: boolean }
}

/** Kilometre allowance on the ACI table for a mid-size car. */
const perKilometre = 0.4504

function expense(spec: Omit<Expense, 'total' | 'receipts' | 'confidence' | 'approvers'> & Partial<Pick<Expense, 'receipts' | 'confidence' | 'approvers'>>): Expense {
  const total = cents(spec.lines.reduce((sum, line) => sum + line.amount, 0))
  const company = companyOf(spec.companyId)
  const worker = workerOf(spec.workerId)
  const approvers = spec.approvers ?? (total > company.thresholds.expense ? [company.ownerId] : [worker?.managerId ?? company.ownerId])
  return { receipts: spec.lines.filter((line) => line.category !== 'mileage').length, confidence: 0.93, ...spec, total, approvers }
}

const merchants: Record<ExpenseCategory, string[]> = {
  hotel: ['Hotel Porta Nuova', 'Albergo del Duomo', 'Hotel Stazione Centrale'],
  meal: ['Trattoria del Mercato', 'Bar Centrale', 'Osteria La Pergola', 'Ristorante Il Portico', 'Pizzeria Da Gino'],
  mileage: ['—'],
  train: ['Ferrovie Regionali', 'Alta Velocità Italia'],
  flight: ['Litora Air'],
  taxi: ['Radio Taxi Milano', 'Taxi Bergamo'],
  parking: ['Parcheggio Stazione', 'Autosilo Centro'],
  fuel: ['Stazione di servizio Est', 'Carburanti Adda'],
  supplies: ['Utensileria Bergamasca', 'Cartoleria Moderna', 'Ferramenta Brembo'],
  tolls: ['Autostrade del Nord'],
}

// What each of Lumen's approved expenses was, by its kind.
const lumenExpenseTitle: Partial<Record<ExpenseCategory, Text>> & Record<'meal' | 'mileage' | 'parking' | 'tolls' | 'supplies' | 'fuel' | 'train', Text> = {
  meal: t('Lunch with a supplier', 'Pranzo con un fornitore'),
  mileage: t('Own car to a client', 'Auto propria da un cliente'),
  parking: t('Parking at a client', 'Parcheggio da un cliente'),
  tolls: t('Motorway tolls', 'Pedaggi autostradali'),
  supplies: t('Spare tools', 'Utensili di ricambio'),
  fuel: t('Van fuel', 'Gasolio furgone'),
  train: t('Train to a client', 'Treno da un cliente'),
}

/** Officine Lumen's 30 November expenses: 27 approved, 3 waiting for a decision. */
function lumenExpenses(): Expense[] {
  const named: Expense[] = [
    expense({ id: 'exp-lumen-riva-stuttgart', companyId: 'lumen', workerId: 'lumen-marco-riva', title: t('Trip to Stuttgart, 17–19 November', 'Trasferta a Stoccarda, 17–19 novembre'), submittedOn: '2026-11-29', projectId: 'OL-2611', status: 'in-inbox', confidence: 0.88, foreign: true, lines: [{ category: 'hotel', merchant: 'Hotel am Messegelände', date: '2026-11-19', amount: 486, vatRate: 0.07, nights: 3 }, { category: 'meal', merchant: 'Restaurant Schlossgarten', date: '2026-11-17', amount: 52, vatRate: 0.19, with: t('the client Hagen Maschinenbau', 'il cliente Hagen Maschinenbau') }, { category: 'meal', merchant: 'Restaurant Schlossgarten', date: '2026-11-18', amount: 49, vatRate: 0.19, with: t('the client Hagen Maschinenbau', 'il cliente Hagen Maschinenbau') }, { category: 'meal', merchant: 'Gasthaus zur Messe', date: '2026-11-19', amount: 53, vatRate: 0.19, with: t('the client Hagen Maschinenbau', 'il cliente Hagen Maschinenbau') }] }),
    expense({ id: 'exp-lumen-pagnoncelli-brescia', companyId: 'lumen', workerId: 'lumen-marco-pagnoncelli', title: t('Trip to Brescia, acceptance test at a client, 24–25 November', 'Trasferta a Brescia, collaudo dal cliente, 24–25 novembre'), submittedOn: '2026-11-28', projectId: 'OL-2604', status: 'in-inbox', confidence: 0.93, approvers: ['lumen-sergio-valli', 'lumen-andrea-ferri'], lines: [{ category: 'hotel', merchant: 'Hotel Vittoria Brescia', date: '2026-11-24', amount: 118, vatRate: 0.1 }, { category: 'meal', merchant: 'Osteria La Pergola', date: '2026-11-24', amount: 22.5, vatRate: 0.1 }, { category: 'meal', merchant: 'Bar Centrale', date: '2026-11-25', amount: 19, vatRate: 0.1 }, { category: 'mileage', merchant: '—', date: '2026-11-25', amount: 227, vatRate: 0, km: 504 }] }),
    expense({ id: 'exp-lumen-gritti-inserts', companyId: 'lumen', workerId: 'lumen-matteo-gritti', title: t('Lathe inserts, urgent purchase', 'Inserti per il tornio, acquisto urgente'), submittedOn: '2026-11-27', status: 'in-inbox', confidence: 0.91,
      outOfPolicy: { cash: true, reason: t('Paid in cash: the refund is taxed in the payslip. Receipt without the company’s tax code (policy, art. 3)', 'Pagato in contanti: il rimborso va tassato in busta. Scontrino senza il codice fiscale dell’azienda (policy, art. 3)') }, lines: [{ category: 'supplies', merchant: 'Utensileria Bergamasca', date: '2026-11-27', amount: 128.4, vatRate: 0.22 }] }),
  ]
  // 27 approved, adding up to €3,418.60 reimbursed with the December 10 salaries.
  const people = workers.filter((worker) => worker.companyId === 'lumen' && worker.kind === 'employee' && worker.status === 'active').map((worker) => worker.id)
  const approved: Expense[] = []
  let left = 3418.6
  for (let index = 0; index < 27; index += 1) {
    const next = random(`expense:lumen:${index}`)
    const category = pick(['meal', 'mileage', 'parking', 'tolls', 'supplies', 'fuel', 'train'] as const, next())
    const amount = index === 26 ? cents(left) : cents(category === 'mileage' ? Math.round(40 + next() * 260) * perKilometre : 12 + next() * 180)
    left = cents(left - amount)
    const date = `2026-11-${pad(2 + Math.floor(next() * 25))}`
    approved.push(
      expense({
        id: `exp-lumen-${pad(index + 1)}`,
        companyId: 'lumen',
        workerId: pick(people, next()),
        title: lumenExpenseTitle[category],
        submittedOn: addDays(date, 1),
        status: 'approved',
        reimbursedWith: '2026-12-10',
        lines: [{ category, merchant: pick(merchants[category], next()), date, amount, vatRate: category === 'mileage' ? 0 : 0.22, km: category === 'mileage' ? Math.round(amount / perKilometre) : undefined }],
      }),
    )
  }
  return [...named, ...approved]
}

function companyExpenses(companyId: CompanyId, count: number): Expense[] {
  const people = workers.filter((worker) => worker.companyId === companyId && worker.kind === 'employee' && worker.status === 'active').map((worker) => worker.id)
  const companyProjects = projects.filter((project) => project.companyId === companyId).map((project) => project.id)
  return Array.from({ length: count }, (_, index) => {
    const next = random(`expense:${companyId}:${index}`)
    const category = pick(['meal', 'train', 'taxi', 'hotel', 'mileage', 'parking'] as const, next())
    const amount = cents(category === 'hotel' ? 90 + next() * 120 : category === 'mileage' ? Math.round(30 + next() * 200) * perKilometre : 10 + next() * 90)
    const date = `2026-${pick(['09', '10', '11', '11'], next())}-${pad(1 + Math.floor(next() * 27))}`
    const status: ExpenseStatus = date < '2026-11-01' ? 'reimbursed' : next() < 0.75 ? 'approved' : 'submitted'
    return expense({
      id: `exp-${companyId}-${pad(index + 1)}`,
      companyId,
      workerId: pick(people, next()),
      title: t('Business expense', 'Spesa di lavoro'),
      submittedOn: addDays(date, 1),
      projectId: companyProjects.length && next() < 0.6 ? pick(companyProjects, next()) : undefined,
      status,
      reimbursedWith: status === 'reimbursed' ? payDate(companyId, monthOf(addDays(date, 20)) as PayMonth) : undefined,
      lines: [{ category, merchant: pick(merchants[category], next()), date, amount, vatRate: category === 'mileage' ? 0 : 0.1, km: category === 'mileage' ? Math.round(amount / perKilometre) : undefined }],
    })
  })
}

const expenses: Expense[] = [
  ...lumenExpenses(),
  // Studio Faro: the client dinner the expenses agent put on the wrong project (scenario 4).
  expense({ id: 'exp-faro-dinner-bianchi', companyId: 'faro', workerId: 'faro-marco-ponti', title: t('Dinner with Bianchi Impianti', 'Cena con Bianchi Impianti'), submittedOn: '2026-11-27', projectId: 'SF-028', status: 'submitted', confidence: 0.71, lines: [{ category: 'meal', merchant: 'Ristorante Il Portico', date: '2026-11-26', amount: 186, vatRate: 0.1 }] }),
  ...companyExpenses('faro', 13),
  ...companyExpenses('sette-archi', 3),
  ...companyExpenses('altea', 18),
]

// --- Deadlines --------------------------------------------------------------------------------

type DeadlineKind =
  | 'probation-end'
  | 'fixed-term-end'
  | 'f24'
  | 'uniemens'
  | 'payroll-book'
  | 'thirteenth'
  | 'tfr-tax-advance'
  | 'inail-premium'
  | 'cu'
  | 'unilav-hire'
  | 'unilav-termination'
  | 'id-document'
  | 'licence'
  | 'safety-training'
  | 'medical-visit'
  | 'risk-assessment'
  | 'equipment-check'
  | 'evacuation-drill'
/** Safety deadlines are the compliance agent's; the rest are the filings agent's and the documents agent's. */
const safetyKinds: DeadlineKind[] = ['safety-training', 'medical-visit', 'risk-assessment', 'equipment-check', 'evacuation-drill', 'licence']
type Deadline = {
  id: string
  companyId: CompanyId
  kind: DeadlineKind
  due: string
  /** The people it concerns. */
  workerIds: string[]
  status: 'to-decide' | 'to-book' | 'booked' | 'ready' | 'in-progress' | 'to-do' | 'expired' | 'done'
  /** What it is about, when the kind alone doesn't say: a course, a document, the F24 of a month. */
  subject?: Text
  hours?: number
  amountRef?: string
  owner: AgentId
}

const deadlines: Deadline[] = [
  // Officine Lumen: the 12 open safety deadlines.
  { id: 'dl-lumen-forklift', companyId: 'lumen', kind: 'safety-training', due: '2026-12-15', workerIds: ['lumen-luca-pesenti', 'lumen-ivan-bonomi', 'lumen-omar-ghisleni'], status: 'booked', subject: t('Forklift refresher', 'Aggiornamento carrellisti'), hours: 4, owner: 'compliance' },
  { id: 'dl-lumen-pesenti-licence', companyId: 'lumen', kind: 'licence', due: '2026-12-18', workerIds: ['lumen-luca-pesenti'], status: 'booked', subject: t('Forklift licence', 'Patentino carrellista'), owner: 'documents' },
  { id: 'dl-lumen-rls', companyId: 'lumen', kind: 'safety-training', due: '2026-12-31', workerIds: ['lumen-davide-beretta'], status: 'to-book', subject: t('Safety representative refresher', 'Aggiornamento RLS'), hours: 4, owner: 'compliance' },
  { id: 'dl-lumen-visits', companyId: 'lumen', kind: 'medical-visit', due: '2027-01-14', workerIds: ['lumen-davide-locatelli', 'lumen-stefano-pozzi', 'lumen-marco-gotti', 'lumen-cristian-mazzola'], status: 'to-book', subject: t('Periodic visits, assembly', 'Visite periodiche del Montaggio'), owner: 'compliance' },
  { id: 'dl-lumen-fire-warden', companyId: 'lumen', kind: 'safety-training', due: '2027-01-20', workerIds: ['lumen-marco-gotti'], status: 'to-book', subject: t('Fire warden, high risk', 'Addetto antincendio, rischio alto'), hours: 16, owner: 'compliance' },
  { id: 'dl-lumen-fire-brembilla', companyId: 'lumen', kind: 'safety-training', due: '2027-01-22', workerIds: ['lumen-elisa-brembilla'], status: 'booked', subject: t('Fire safety, medium risk', 'Antincendio rischio medio'), hours: 8, owner: 'compliance' },
  { id: 'dl-lumen-evacuation', companyId: 'lumen', kind: 'evacuation-drill', due: '2027-01-31', workerIds: [], status: 'booked', owner: 'compliance' },
  { id: 'dl-lumen-dvr', companyId: 'lumen', kind: 'risk-assessment', due: '2027-01-31', workerIds: [], status: 'to-do', subject: t('Risk assessment updated with the AI agents', 'DVR da aggiornare con gli agenti AI'), owner: 'compliance' },
  { id: 'dl-lumen-supervisors', companyId: 'lumen', kind: 'safety-training', due: '2027-02-28', workerIds: ['lumen-sergio-valli', 'lumen-fabio-cortesi'], status: 'to-book', subject: t('Supervisors refresher', 'Aggiornamento preposti'), hours: 6, owner: 'compliance' },
  { id: 'dl-lumen-first-aid', companyId: 'lumen', kind: 'safety-training', due: '2027-03-30', workerIds: ['lumen-paolo-rinaldi'], status: 'to-book', subject: t('First aid refresher', 'Aggiornamento primo soccorso'), hours: 4, owner: 'compliance' },
  { id: 'dl-lumen-crane', companyId: 'lumen', kind: 'equipment-check', due: '2027-04-30', workerIds: [], status: 'booked', subject: t('Periodic check of the overhead crane', 'Verifica periodica del carroponte'), owner: 'compliance' },
  { id: 'dl-lumen-employer-course', companyId: 'lumen', kind: 'safety-training', due: '2027-05-24', workerIds: ['lumen-andrea-ferri'], status: 'to-book', subject: t('Employer’s safety course', 'Corso datore di lavoro'), hours: 16, owner: 'compliance' },
  // Done this week, for Sara Colombo's start.
  { id: 'dl-lumen-colombo-training', companyId: 'lumen', kind: 'safety-training', due: '2026-11-28', workerIds: ['lumen-sara-colombo'], status: 'done', subject: t('High-risk training', 'Formazione rischio alto'), hours: 16, owner: 'compliance' },
  { id: 'dl-lumen-colombo-visit', companyId: 'lumen', kind: 'medical-visit', due: '2026-11-27', workerIds: ['lumen-sara-colombo'], status: 'done', subject: t('Pre-employment visit: fit', 'Visita preventiva: idonea'), owner: 'compliance' },
  // Officine Lumen: people, contracts and filings.
  { id: 'dl-lumen-previtali-probation', companyId: 'lumen', kind: 'probation-end', due: '2026-12-12', workerIds: ['lumen-ilaria-previtali'], status: 'to-decide', owner: 'compliance' },
  { id: 'dl-lumen-gritti-term', companyId: 'lumen', kind: 'fixed-term-end', due: '2026-12-15', workerIds: ['lumen-matteo-gritti'], status: 'to-decide', owner: 'compliance' },
  { id: 'dl-lumen-colombo-unilav', companyId: 'lumen', kind: 'unilav-hire', due: '2026-11-30', workerIds: ['lumen-sara-colombo'], status: 'ready', owner: 'filings' },
  { id: 'dl-lumen-mazzoleni-unilav', companyId: 'lumen', kind: 'unilav-termination', due: '2026-12-05', workerIds: ['lumen-giorgio-mazzoleni'], status: 'ready', owner: 'filings' },
  { id: 'dl-lumen-mazzoleni-id', companyId: 'lumen', kind: 'id-document', due: '2026-11-20', workerIds: ['lumen-giorgio-mazzoleni'], status: 'expired', subject: t('Identity card', 'Carta d’identità'), owner: 'documents' },
  { id: 'dl-lumen-bonomi-licence', companyId: 'lumen', kind: 'id-document', due: '2027-02-04', workerIds: ['lumen-ivan-bonomi'], status: 'to-do', subject: t('Driving licence C', 'Patente C'), owner: 'documents' },
]

/** The filings calendar every company shares, from the November payroll to the CU. */
function filingDeadlines(companyId: CompanyId): Deadline[] {
  const status = (due: string): Deadline['status'] => (due <= today ? 'done' : 'ready')
  return [
    { id: `dl-${companyId}-f24-11`, companyId, kind: 'f24', due: '2026-12-16', workerIds: [], status: 'ready', amountRef: `f24-${companyId}-2026-11`, owner: 'filings' },
    { id: `dl-${companyId}-tfr-tax`, companyId, kind: 'tfr-tax-advance', due: '2026-12-16', workerIds: [], status: 'in-progress', owner: 'filings' },
    ...(companyId === 'lumen' ? [{ id: 'dl-lumen-thirteenth', companyId, kind: 'thirteenth' as const, due: '2026-12-24', workerIds: [], status: 'in-progress' as const, owner: 'payroll' as const }] : []),
    { id: `dl-${companyId}-uniemens-11`, companyId, kind: 'uniemens', due: '2026-12-31', workerIds: [], status: 'in-progress', owner: 'filings' },
    { id: `dl-${companyId}-lul-11`, companyId, kind: 'payroll-book', due: '2026-12-31', workerIds: [], status: 'in-progress', owner: 'filings' },
    { id: `dl-${companyId}-inail`, companyId, kind: 'inail-premium', due: '2027-02-16', workerIds: [], status: 'to-do', owner: 'filings' },
    { id: `dl-${companyId}-cu`, companyId, kind: 'cu', due: '2027-03-16', workerIds: [], status: 'to-do', owner: 'filings' },
    { id: `dl-${companyId}-f24-10`, companyId, kind: 'f24', due: '2026-11-16', workerIds: [], status: status('2026-11-16'), amountRef: `f24-${companyId}-2026-10`, owner: 'filings' },
  ]
}

const otherSafety: Deadline[] = [
  { id: 'dl-faro-first-aid', companyId: 'faro', kind: 'safety-training', due: '2027-01-26', workerIds: ['faro-elena-rota'], status: 'to-book', subject: t('First aid, group C', 'Primo soccorso, gruppo C'), hours: 12, owner: 'compliance' },
  { id: 'dl-faro-vdt', companyId: 'faro', kind: 'medical-visit', due: '2027-02-10', workerIds: ['faro-tommaso-bassi', 'faro-alice-moretti', 'faro-davide-colombo'], status: 'to-book', subject: t('Screen workers’ visits', 'Visite per videoterminalisti'), owner: 'compliance' },
  { id: 'dl-faro-haddad-probation', companyId: 'faro', kind: 'safety-training', due: '2026-12-18', workerIds: ['faro-omar-haddad'], status: 'booked', subject: t('General training', 'Formazione generale'), hours: 4, owner: 'compliance' },
  { id: 'dl-faro-dvr', companyId: 'faro', kind: 'risk-assessment', due: '2027-03-31', workerIds: [], status: 'to-do', subject: t('Risk assessment updated with the AI agents', 'DVR da aggiornare con gli agenti AI'), owner: 'compliance' },
  { id: 'dl-sette-archi-haccp', companyId: 'sette-archi', kind: 'safety-training', due: '2026-12-09', workerIds: ['sette-archi-kevin-osei', 'sette-archi-lucia-bertelli'], status: 'booked', subject: t('Food hygiene (HACCP) refresher', 'Aggiornamento HACCP'), hours: 4, owner: 'compliance' },
  { id: 'dl-sette-archi-fire', companyId: 'sette-archi', kind: 'safety-training', due: '2027-01-13', workerIds: ['sette-archi-laura-venturi'], status: 'to-book', subject: t('Fire safety, medium risk', 'Antincendio rischio medio'), hours: 8, owner: 'compliance' },
  { id: 'dl-sette-archi-visits', companyId: 'sette-archi', kind: 'medical-visit', due: '2027-01-20', workerIds: ['sette-archi-matteo-rinaldi', 'sette-archi-pietro-galli'], status: 'to-book', subject: t('Periodic visits, kitchen', 'Visite periodiche della cucina'), owner: 'compliance' },
  { id: 'dl-sette-archi-hood', companyId: 'sette-archi', kind: 'equipment-check', due: '2026-12-15', workerIds: [], status: 'booked', subject: t('Kitchen hood cleaning and check', 'Pulizia e verifica della cappa'), owner: 'compliance' },
  { id: 'dl-altea-forklift', companyId: 'altea', kind: 'safety-training', due: '2026-12-11', workerIds: [], status: 'booked', subject: t('Forklift refresher, 38 people', 'Aggiornamento carrellisti, 38 persone'), hours: 4, owner: 'compliance' },
  { id: 'dl-altea-visits', companyId: 'altea', kind: 'medical-visit', due: '2027-01-18', workerIds: [], status: 'to-book', subject: t('Periodic visits, 112 people', 'Visite periodiche, 112 persone'), owner: 'compliance' },
  { id: 'dl-altea-racks', companyId: 'altea', kind: 'equipment-check', due: '2027-01-29', workerIds: [], status: 'to-book', subject: t('Shelving inspection, Turin North', 'Verifica scaffalature, Torino Nord'), owner: 'compliance' },
  { id: 'dl-altea-dvr', companyId: 'altea', kind: 'risk-assessment', due: '2027-02-26', workerIds: [], status: 'to-do', subject: t('Risk assessment updated with the AI agents', 'DVR da aggiornare con gli agenti AI'), owner: 'compliance' },
]

const allDeadlines: Deadline[] = [...deadlines, ...otherSafety, ...(['lumen', 'faro', 'sette-archi', 'altea'] as const).flatMap(filingDeadlines)].sort((a, b) => a.due.localeCompare(b.due))

// --- Incentives -------------------------------------------------------------------------------

type IncentiveKind =
  | 'under-30-exemption'
  | 'result-bonus-tax'
  | 'hiring-super-deduction'
  | 'training-fund'
  | 'women-bonus-2026'
  | 'zes-bonus-2026'
  | 'cohesion-youth-bonus'
  | 'youth-bonus-2026'
  | 'stabilisation-under-35'
type Incentive = {
  id: string
  companyId: CompanyId
  kind: IncentiveKind
  /** The law it rests on. */
  law: string
  workerIds: string[]
  status: 'to-activate' | 'active' | 'not-applicable' | 'to-assess'
  /** Estimated benefit over the next 12 months. */
  benefit: number
  /** Why it applies or doesn't, as the savings agent says it. */
  reason: Text
}

const incentives: Incentive[] = [
  { id: 'inc-lumen-under30', companyId: 'lumen', kind: 'under-30-exemption', law: 'L. 205/2017', workerIds: ['lumen-sara-colombo'], status: 'to-activate', benefit: 3000, reason: t('From 1 December, 29, never hired on a permanent contract', 'Dal 1/12, 29 anni, mai assunta a tempo indeterminato') },
  { id: 'inc-lumen-result-bonus', companyId: 'lumen', kind: 'result-bonus-tax', law: 'L. 199/2025', workerIds: [], status: 'to-activate', benefit: 1600, reason: t('42 people, company agreement of 2025, up to €5,000', '42 persone, accordo aziendale del 2025, fino a 5.000 €') },
  { id: 'inc-lumen-super-deduction', companyId: 'lumen', kind: 'hiring-super-deduction', law: 'D.Lgs. 216/2023', workerIds: ['lumen-sara-colombo', 'lumen-ilaria-previtali', 'lumen-luca-pesenti'], status: 'to-activate', benefit: 1850, reason: t('Tax saving for the company, in the 2027 return', 'Risparmio fiscale dell’azienda, dichiarazione 2027') },
  { id: 'inc-lumen-training-fund', companyId: 'lumen', kind: 'training-fund', law: 'L. 388/2000', workerIds: ['lumen-luca-pesenti', 'lumen-ivan-bonomi', 'lumen-omar-ghisleni'], status: 'to-activate', benefit: 2170, reason: t('Forklift course, 3 people', 'Corso carrellisti, 3 persone') },
  { id: 'inc-lumen-women', companyId: 'lumen', kind: 'women-bonus-2026', law: 'DL 62/2026', workerIds: [], status: 'not-applicable', benefit: 0, reason: t('No hire that allows it', 'Nessuna assunzione che lo permetta') },
  { id: 'inc-lumen-zes', companyId: 'lumen', kind: 'zes-bonus-2026', law: 'DL 62/2026', workerIds: [], status: 'not-applicable', benefit: 0, reason: t('Lombardy is outside the single ZES', 'La Lombardia è fuori dalla ZES unica') },
  { id: 'inc-lumen-cohesion', companyId: 'lumen', kind: 'cohesion-youth-bonus', law: 'DL 60/2024', workerIds: [], status: 'not-applicable', benefit: 0, reason: t('Closed: it covered hires until 31/12/2025', 'Chiuso: copriva le assunzioni fino al 31/12/2025') },
  { id: 'inc-lumen-youth-2026', companyId: 'lumen', kind: 'youth-bonus-2026', law: 'DL 62/2026', workerIds: ['lumen-sara-colombo'], status: 'to-assess', benefit: 0, reason: t('Not for Sara, who worked until October: to assess for the next hires', 'Non per Sara, che ha lavorato fino a ottobre: da valutare per le prossime assunzioni') },
  { id: 'inc-lumen-youth-pesenti', companyId: 'lumen', kind: 'youth-bonus-2026', law: 'DL 62/2026', workerIds: ['lumen-luca-pesenti'], status: 'active', benefit: 6000, reason: t('Hired on 2/2/2026 at 30, never before on a permanent contract', 'Assunto il 2/2/2026 a 30 anni, mai prima a tempo indeterminato') },
  { id: 'inc-faro-stabilisation', companyId: 'faro', kind: 'stabilisation-under-35', law: 'DL 62/2026', workerIds: ['faro-omar-haddad'], status: 'to-assess', benefit: 0, reason: t('An apprenticeship, not a fixed-term contract: check before applying', 'Un apprendistato, non un contratto a termine: da verificare prima della domanda') },
  { id: 'inc-faro-super-deduction', companyId: 'faro', kind: 'hiring-super-deduction', law: 'D.Lgs. 216/2023', workerIds: ['faro-omar-haddad'], status: 'active', benefit: 1240, reason: t('Net headcount increase in 2025', 'Incremento netto dell’organico nel 2025') },
  { id: 'inc-sette-archi-training', companyId: 'sette-archi', kind: 'training-fund', law: 'L. 388/2000', workerIds: ['sette-archi-kevin-osei', 'sette-archi-lucia-bertelli'], status: 'to-activate', benefit: 640, reason: t('HACCP refresher, 2 people', 'Aggiornamento HACCP, 2 persone') },
  { id: 'inc-altea-result-bonus', companyId: 'altea', kind: 'result-bonus-tax', law: 'L. 199/2025', workerIds: [], status: 'active', benefit: 48200, reason: t('Group agreement of 2026, 590 people', 'Accordo di gruppo del 2026, 590 persone') },
  { id: 'inc-altea-training', companyId: 'altea', kind: 'training-fund', law: 'L. 388/2000', workerIds: [], status: 'to-activate', benefit: 18400, reason: t('Forklift and safety courses, 38 people', 'Corsi carrellisti e sicurezza, 38 persone') },
  { id: 'inc-altea-super-deduction', companyId: 'altea', kind: 'hiring-super-deduction', law: 'D.Lgs. 216/2023', workerIds: [], status: 'to-activate', benefit: 26900, reason: t('32 more people since January', '32 persone in più da gennaio') },
]

// --- Agents -----------------------------------------------------------------------------------

/** Every agent People has: the client's (they work for a company) and People's own (they work for People). */
const agentIds = [
  'super',
  'verifier',
  'hiring',
  'onboarding',
  'documents',
  'attendance',
  'shifts',
  'payroll',
  'filings',
  'expenses',
  'compliance',
  'savings',
  'employee-assistant',
  'analyst',
  'payments',
  'devices',
  'benefits',
  'setup',
  'projects',
  'collaborators',
  'grants',
  'tasks',
  'integrations',
  'sales',
  'support',
  'content',
  'partners',
  'studio',
  'reviews',
] as const
type AgentId = (typeof agentIds)[number]
const peopleSideAgents: AgentId[] = ['sales', 'support', 'content', 'partners', 'studio']
type Autonomy = 'suggest' | 'confirm' | 'notify' | 'autonomous' | 'fixed'
type RiskClass = 'high' | 'not-high' | 'to-assess' | 'system'
type AgentBasis = 'notice' | 'art-4-agreement' | 'dpia' | 'diagnoses-hidden' | 'device-notice'

/** An agent at work for a company: who watches it, how far it acts alone, on what grounds, and whether it's on. */
type CompanyAgent = {
  agent: AgentId
  companyId: CompanyId
  supervisorId?: string
  risk: RiskClass
  autonomy: Autonomy
  /** The law keeps it at this autonomy: decisions about a person. */
  locked?: boolean
  bases: AgentBasis[]
  missing: AgentBasis[]
  enabled: boolean
  /** Work closed last night and waiting in its queue. */
  closedTonight: number
  queued: number
  /** Jobs it is running now (people-agents.ts holds them for Officine Lumen). */
  running?: number
}

function companyAgents(companyId: CompanyId): CompanyAgent[] {
  const owner = companyOf(companyId).ownerId
  const hr = { lumen: 'lumen-chiara-rota', faro: 'faro-elena-rota', 'sette-archi': 'sette-archi-laura-venturi', altea: 'altea-piero-viale' }[companyId]
  const advisor = 'advisor'
  const base = (agent: AgentId, rest: Partial<CompanyAgent>): CompanyAgent => ({ agent, companyId, risk: 'not-high', autonomy: 'suggest', bases: ['notice'], missing: [], enabled: true, closedTonight: 0, queued: 0, ...rest })
  const roster: CompanyAgent[] = [
    base('super', { supervisorId: owner, risk: 'system', autonomy: 'fixed', bases: ['notice', 'dpia'] }),
    base('attendance', { supervisorId: hr, risk: 'high', autonomy: 'confirm', bases: ['notice', 'art-4-agreement', 'dpia'], closedTonight: 9, queued: 2 }),
    base('payroll', { supervisorId: advisor, risk: 'to-assess', autonomy: 'suggest', locked: true, bases: ['notice', 'dpia'], closedTonight: 6, queued: 1 }),
    base('documents', { supervisorId: hr, autonomy: 'notify', bases: ['notice', 'diagnoses-hidden'], closedTonight: 11 }),
    base('compliance', { supervisorId: hr, autonomy: 'notify', closedTonight: 5, queued: 1 }),
    base('expenses', { supervisorId: owner, autonomy: 'confirm', locked: true, closedTonight: 6, queued: 3 }),
    base('savings', { supervisorId: advisor, autonomy: 'suggest', closedTonight: 2, queued: 1 }),
    base('shifts', { risk: 'high', autonomy: 'suggest', missing: ['dpia'], enabled: companyId !== 'lumen' }),
    base('devices', { missing: ['device-notice'], enabled: companyId !== 'lumen' }),
    base('verifier', { supervisorId: owner, risk: 'system', autonomy: 'fixed', closedTonight: 0 }),
    base('hiring', { supervisorId: owner, autonomy: 'suggest', locked: true }),
    base('onboarding', { supervisorId: hr, autonomy: 'notify', closedTonight: 2 }),
    base('filings', { supervisorId: advisor, autonomy: 'confirm', closedTonight: 3 }),
    base('employee-assistant', { supervisorId: hr, autonomy: 'autonomous' }),
    base('analyst', { supervisorId: owner, autonomy: 'autonomous', closedTonight: 1 }),
    base('payments', { supervisorId: owner, autonomy: 'confirm', closedTonight: 2 }),
    base('benefits', { supervisorId: hr, autonomy: 'suggest' }),
    base('setup', { supervisorId: owner, autonomy: 'confirm' }),
    base('projects', { supervisorId: owner, autonomy: 'notify' }),
  ]
  if (companyId === 'faro') roster.push(base('collaborators', { supervisorId: hr, autonomy: 'confirm', closedTonight: 3, queued: 2 }), base('grants', { supervisorId: owner, autonomy: 'suggest', closedTonight: 1 }), base('tasks', { supervisorId: 'faro-marco-ponti', autonomy: 'notify', closedTonight: 4 }))
  if (companyId === 'altea') roster.push(base('integrations', { supervisorId: 'altea-luisa-gili', autonomy: 'notify', closedTonight: 4 }))
  // Officine Lumen's badge terminal stopped answering at 2:14 (people-agents.ts): its integrations agent is on it.
  if (companyId === 'lumen') roster.push(base('integrations', { supervisorId: hr, autonomy: 'notify' }))
  return roster
}

/** An approval the super agent brings to a person: prepared by an agent, checked by the verification agent. */
type InboxKind = 'expense' | 'overtime' | 'incentive' | 'leave' | 'payroll' | 'shifts-publish' | 'contractor-risk' | 'project-risk' | 'uncalled-shift' | 'filing'
type InboxItem = {
  id: string
  companyId: CompanyId
  kind: InboxKind
  /** What it's about: an expense, an anomaly, an incentive, a project… */
  ref: { type: 'expense' | 'anomaly' | 'incentive' | 'leave' | 'payroll' | 'project' | 'worker' | 'shift-week'; id: string }
  workerId?: string
  amount?: number
  /** A yearly amount, for an incentive. */
  perYear?: boolean
  due: string
  /** Why a person must decide. */
  reason: 'over-expense-threshold' | 'agents-disagree' | 'over-incentive-threshold' | 'first-of-its-kind' | 'filing-or-payment' | 'legal-risk' | 'low-confidence' | 'decision-about-a-person'
  preparedBy: AgentId
  confidence: number
  verification: 'agrees' | 'disagrees'
  /** The person who decides. */
  deciderId: string
  arrivedAt: string
  status: 'pending' | 'approved' | 'rejected' | 'correction-asked'
  sources: string[]
  /** Approvals of the same kind already given: at three the super agent proposes to automate it. */
  sameApproved?: number
}

const inbox: InboxItem[] = [
  { id: 'in-lumen-riva-expense', companyId: 'lumen', kind: 'expense', ref: { type: 'expense', id: 'exp-lumen-riva-stuttgart' }, workerId: 'lumen-marco-riva', amount: 640, due: '2026-11-29', reason: 'over-expense-threshold', preparedBy: 'expenses', confidence: 0.88, verification: 'agrees', deciderId: 'lumen-andrea-ferri', arrivedAt: '2026-11-29T06:31:00+01:00', status: 'pending', sources: ['fattura-hotel.pdf', 'scontrino-1.jpg', 'scontrino-2.jpg', 'scontrino-3.jpg', 'calendar:lumen-marco-riva:2026-11-17/2026-11-19', 'policy-spese-2026#art-4'], sameApproved: 2 },
  { id: 'in-lumen-brembilla-overtime', companyId: 'lumen', kind: 'overtime', ref: { type: 'anomaly', id: 'an-lumen-02' }, workerId: 'lumen-elisa-brembilla', amount: 47.8, due: '2026-11-30', reason: 'agents-disagree', preparedBy: 'attendance', confidence: 0.74, verification: 'disagrees', deciderId: 'lumen-andrea-ferri', arrivedAt: '2026-11-29T02:14:00+01:00', status: 'pending', sources: ['timbrature:lumen-elisa-brembilla:2026-11-24', 'turno-qualita', 'regolamento#art-7'] },
  { id: 'in-lumen-colombo-under30', companyId: 'lumen', kind: 'incentive', ref: { type: 'incentive', id: 'inc-lumen-under30' }, workerId: 'lumen-sara-colombo', amount: 3000, perYear: true, due: '2026-12-01', reason: 'over-incentive-threshold', preparedBy: 'savings', confidence: 0.91, verification: 'agrees', deciderId: 'lumen-andrea-ferri', arrivedAt: '2026-11-28T18:02:00+01:00', status: 'pending', sources: ['contratto:lumen-sara-colombo', 'L. 205/2017 art. 1 c. 100', 'estratto-conto-inps:lumen-sara-colombo'] },
  // Waiting for Chiara Rota, and for the advisor.
  { id: 'in-lumen-mazzoleni-leave', companyId: 'lumen', kind: 'leave', ref: { type: 'anomaly', id: 'an-lumen-07' }, workerId: 'lumen-giorgio-mazzoleni', due: '2026-11-30', reason: 'decision-about-a-person', preparedBy: 'attendance', confidence: 0.93, verification: 'agrees', deciderId: 'lumen-chiara-rota', arrivedAt: '2026-11-27T09:12:00+01:00', status: 'pending', sources: ['saldo-ferie:lumen-giorgio-mazzoleni', 'risposta:lumen-giorgio-mazzoleni:2026-11-27'] },
  { id: 'in-lumen-bonfanti-call', companyId: 'lumen', kind: 'uncalled-shift', ref: { type: 'anomaly', id: 'an-lumen-05' }, workerId: 'lumen-mirko-bonfanti', amount: 84.6, due: '2026-11-30', reason: 'legal-risk', preparedBy: 'attendance', confidence: 0.88, verification: 'agrees', deciderId: 'lumen-chiara-rota', arrivedAt: '2026-11-29T02:16:00+01:00', status: 'pending', sources: ['timbrature:lumen-mirko-bonfanti:2026-11-21', 'chiamate-intermittenti'] },
  { id: 'in-lumen-payroll-11', companyId: 'lumen', kind: 'payroll', ref: { type: 'payroll', id: 'run-lumen-2026-11' }, due: '2026-11-30', reason: 'filing-or-payment', preparedBy: 'payroll', confidence: 0.96, verification: 'agrees', deciderId: 'advisor', arrivedAt: '2026-11-29T05:40:00+01:00', status: 'pending', sources: ['cartellino-novembre', 'ccnl-c011', 'variazioni-novembre'] },
  // Studio Faro.
  { id: 'in-faro-bianchi-risk', companyId: 'faro', kind: 'project-risk', ref: { type: 'project', id: 'SF-031' }, amount: 24180, due: '2026-12-02', reason: 'low-confidence', preparedBy: 'projects', confidence: 0.86, verification: 'agrees', deciderId: 'faro-marco-ponti', arrivedAt: '2026-11-29T03:05:00+01:00', status: 'pending', sources: ['timesheet:SF-031', 'sal:SF-031', 'calendario:SF-031'] },
  { id: 'in-faro-galli-risk', companyId: 'faro', kind: 'contractor-risk', ref: { type: 'worker', id: 'faro-irene-galli' }, workerId: 'faro-irene-galli', due: '2026-12-04', reason: 'legal-risk', preparedBy: 'documents', confidence: 0.77, verification: 'agrees', deciderId: 'faro-giulia-negri', arrivedAt: '2026-11-28T22:40:00+01:00', status: 'pending', sources: ['calendario:faro-irene-galli', 'fatture:faro-irene-galli', 'postazioni'] },
  // Two notices the collaborators agent filled in for Studio Faro's administration: sent only once a person confirms.
  { id: 'in-faro-pasini-notice', companyId: 'faro', kind: 'filing', ref: { type: 'worker', id: 'faro-marco-pasini' }, workerId: 'faro-marco-pasini', due: '2026-11-30', reason: 'filing-or-payment', preparedBy: 'collaborators', confidence: 0.95, verification: 'agrees', deciderId: 'faro-elena-rota', arrivedAt: '2026-11-27T18:05:00+01:00', status: 'pending', sources: ['lettera-incarico:faro-marco-pasini', 'modulo-lavoro-autonomo-occasionale'] },
  { id: 'in-faro-ferrante-permit', companyId: 'faro', kind: 'filing', ref: { type: 'worker', id: 'faro-luca-ferrante' }, workerId: 'faro-luca-ferrante', due: '2026-12-04', reason: 'filing-or-payment', preparedBy: 'collaborators', confidence: 0.92, verification: 'agrees', deciderId: 'faro-elena-rota', arrivedAt: '2026-11-28T09:40:00+01:00', status: 'pending', sources: ['contratto-evento:faro-luca-ferrante', 'richiesta-agibilita-inps'] },
  { id: 'in-faro-dinner', companyId: 'faro', kind: 'expense', ref: { type: 'expense', id: 'exp-faro-dinner-bianchi' }, workerId: 'faro-marco-ponti', amount: 186, due: '2026-12-01', reason: 'low-confidence', preparedBy: 'expenses', confidence: 0.71, verification: 'agrees', deciderId: 'faro-giulia-negri', arrivedAt: '2026-11-28T07:10:00+01:00', status: 'pending', sources: ['scontrino-il-portico.jpg', 'calendar:faro-marco-ponti:2026-11-26'] },
  // Trattoria Sette Archi.
  { id: 'in-sette-archi-weekend', companyId: 'sette-archi', kind: 'shifts-publish', ref: { type: 'shift-week', id: '2026-12-01' }, due: '2026-11-30', reason: 'filing-or-payment', preparedBy: 'shifts', confidence: 0.89, verification: 'agrees', deciderId: 'sette-archi-laura-venturi', arrivedAt: '2026-11-28T15:04:00+01:00', status: 'pending', sources: ['disponibilita-intermittenti', 'coperti-previsti', 'contratti'] },
  { id: 'in-sette-archi-cavazza', companyId: 'sette-archi', kind: 'uncalled-shift', ref: { type: 'anomaly', id: 'an-sette-archi-02' }, workerId: 'sette-archi-irene-cavazza', amount: 37.2, due: '2026-11-30', reason: 'legal-risk', preparedBy: 'attendance', confidence: 0.84, verification: 'agrees', deciderId: 'sette-archi-rosa-gualandi', arrivedAt: '2026-11-29T02:22:00+01:00', status: 'pending', sources: ['timbrature:sette-archi-irene-cavazza:2026-11-28'] },
  // Gruppo Altea.
  { id: 'in-altea-payroll-11', companyId: 'altea', kind: 'payroll', ref: { type: 'payroll', id: 'run-altea-2026-11' }, due: '2026-11-30', reason: 'filing-or-payment', preparedBy: 'payroll', confidence: 0.95, verification: 'agrees', deciderId: 'altea-federico-gallo', arrivedAt: '2026-11-29T05:55:00+01:00', status: 'pending', sources: ['hris-di-gruppo', 'ccnl-i100', 'ccnl-h011'] },
  { id: 'in-altea-training', companyId: 'altea', kind: 'incentive', ref: { type: 'incentive', id: 'inc-altea-training' }, amount: 18400, due: '2026-12-10', reason: 'over-incentive-threshold', preparedBy: 'savings', confidence: 0.9, verification: 'agrees', deciderId: 'altea-piero-viale', arrivedAt: '2026-11-27T11:30:00+01:00', status: 'pending', sources: ['catalogo-corsi', 'fondo-interprofessionale'] },
]

/** Who did something: an agent, the super agent, or a person. */
type Actor = { kind: 'agent'; agent: AgentId } | { kind: 'person'; id: string }

type ActionKind =
  | 'documents-read'
  | 'record-filled'
  | 'anomaly-found'
  | 'anomaly-closed'
  | 'correction-asked'
  | 'payslips-calculated'
  | 'difference-explained'
  | 'deadline-added'
  | 'course-booked'
  | 'expense-checked'
  | 'expense-attributed'
  | 'incentive-found'
  | 'payment-prepared'
  | 'f24-prepared'
  | 'filing-prepared'
  | 'margin-recalculated'
  | 'hours-proposed'
  | 'shifts-drafted'
  | 'summary-written'
  | 'sync-completed'
  | 'onboarding-planned'
  | 'approved'
  | 'rejected'
  | 'undone'
/** One line of the agents' register: who, what, on what, with which sources, how sure, under which autonomy, who approved, until when it can be undone. Never edited: an undo is a new line. */
type AgentAction = {
  id: string
  companyId: CompanyId
  at: string
  actor: Actor
  kind: ActionKind
  target?: { type: string; id: string }
  /** How many things it touched (11 documents, 42 payslips). */
  count?: number
  sources: string[]
  confidence?: number
  autonomy?: Autonomy
  approvedBy?: string
  /** Until when "Undo the agent's changes" works, for an action that can be undone. */
  undoableUntil?: string
  verified?: 'agrees' | 'disagrees'
  /** For an undo: the line it reverses. */
  undoes?: string
}

/** Last night's 47 closed jobs at Officine Lumen, by agent, then the earlier days' history of every company. */
function agentHistory(): AgentAction[] {
  const night: [AgentId, ActionKind, number, { type: string; id: string }?][] = [
    ['documents', 'documents-read', 11],
    ['documents', 'record-filled', 1, { type: 'worker', id: 'lumen-giorgio-mazzoleni' }],
    ['attendance', 'anomaly-found', 8],
    ['attendance', 'anomaly-closed', 1, { type: 'anomaly', id: 'an-lumen-03' }],
    ['attendance', 'anomaly-closed', 1, { type: 'anomaly', id: 'an-lumen-08' }],
    ['documents', 'anomaly-closed', 1, { type: 'anomaly', id: 'an-lumen-06' }],
    ['attendance', 'correction-asked', 4],
    ['payroll', 'payslips-calculated', 42, { type: 'payroll', id: 'run-lumen-2026-11' }],
    ['payroll', 'difference-explained', 4],
    ['compliance', 'deadline-added', 3],
    ['compliance', 'course-booked', 2, { type: 'deadline', id: 'dl-lumen-forklift' }],
    ['expenses', 'expense-checked', 30],
    ['savings', 'incentive-found', 4],
    ['payments', 'payment-prepared', 2],
    ['filings', 'f24-prepared', 1, { type: 'f24', id: 'f24-lumen-2026-11' }],
    ['filings', 'filing-prepared', 2],
    ['onboarding', 'onboarding-planned', 1, { type: 'worker', id: 'lumen-sara-colombo' }],
    ['analyst', 'summary-written', 1],
  ]
  // Split the counted jobs into single lines so the night adds up to 47 closed jobs.
  const perJob: [AgentId, ActionKind, number, { type: string; id: string }?][] = []
  for (const [agent, kind, count, target] of night) {
    const lines = kind === 'anomaly-found' ? 4 : kind === 'documents-read' ? 11 : kind === 'expense-checked' ? 5 : kind === 'correction-asked' ? 4 : kind === 'deadline-added' ? 3 : kind === 'difference-explained' ? 4 : kind === 'incentive-found' ? 2 : kind === 'filing-prepared' ? 2 : kind === 'payment-prepared' ? 2 : kind === 'course-booked' ? 2 : 1
    for (let index = 0; index < lines; index += 1) perJob.push([agent, kind, lines === 1 ? count : Math.ceil(count / lines), target])
  }
  const actions: AgentAction[] = perJob.map(([agent, kind, count, target], index) => {
    const minutes = 60 + index * 7
    const at = `2026-11-29T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00+01:00`
    const undoable = ['record-filled', 'anomaly-closed', 'deadline-added', 'course-booked', 'expense-attributed'].includes(kind)
    return {
      id: `act-lumen-${pad(index + 1, 3)}`,
      companyId: 'lumen',
      at,
      actor: { kind: 'agent', agent },
      kind,
      target,
      count,
      sources: kind === 'documents-read' ? ['caricamenti-notte'] : [],
      confidence: 0.9 + ((index * 7) % 9) / 100,
      autonomy: undoable ? 'notify' : 'suggest',
      undoableUntil: undoable ? '2026-12-06T07:00:00+01:00' : undefined,
      verified: 'agrees',
    }
  })
  actions.push({ id: 'act-lumen-summary', companyId: 'lumen', at: '2026-11-29T06:40:00+01:00', actor: { kind: 'agent', agent: 'super' }, kind: 'summary-written', count: 47, sources: [], verified: 'agrees' })
  // Earlier days: people approving, an agent's work undone by a person.
  actions.push(
    { id: 'act-lumen-h01', companyId: 'lumen', at: '2026-11-26T16:20:00+01:00', actor: { kind: 'person', id: 'lumen-chiara-rota' }, kind: 'deadline-added', target: { type: 'deadline', id: 'dl-lumen-evacuation' }, sources: [] },
    { id: 'act-lumen-h02', companyId: 'lumen', at: '2026-11-27T09:40:00+01:00', actor: { kind: 'person', id: 'lumen-chiara-rota' }, kind: 'approved', target: { type: 'deadline', id: 'dl-lumen-colombo-visit' }, sources: [] },
    { id: 'act-lumen-h03', companyId: 'lumen', at: '2026-11-28T17:20:00+01:00', actor: { kind: 'agent', agent: 'documents' }, kind: 'record-filled', target: { type: 'worker', id: 'lumen-sara-colombo' }, sources: ['contratto:lumen-sara-colombo'], confidence: 0.97, autonomy: 'notify', undoableUntil: '2026-12-05T17:20:00+01:00', verified: 'agrees' },
    { id: 'act-lumen-h04', companyId: 'lumen', at: '2026-11-28T17:31:00+01:00', actor: { kind: 'person', id: 'lumen-chiara-rota' }, kind: 'undone', target: { type: 'worker', id: 'lumen-sara-colombo' }, undoes: 'act-lumen-h03', sources: [] },
    // Luca Pesenti's residence, moved on his record from the new identity card he uploaded (artboard R2).
    { id: 'act-lumen-h05', companyId: 'lumen', at: '2026-11-27T11:05:00+01:00', actor: { kind: 'agent', agent: 'documents' }, kind: 'record-filled', target: { type: 'worker', id: 'lumen-luca-pesenti' }, sources: ['carta-identita:lumen-luca-pesenti', 'modulo-iban:lumen-luca-pesenti'], confidence: 0.98, autonomy: 'notify', undoableUntil: '2026-12-04T11:05:00+01:00', verified: 'agrees' },
    // Studio Faro: the dinner on the wrong project, still to be undone (scenario 4).
    { id: 'act-faro-dinner', companyId: 'faro', at: '2026-11-28T07:10:00+01:00', actor: { kind: 'agent', agent: 'expenses' }, kind: 'expense-attributed', target: { type: 'expense', id: 'exp-faro-dinner-bianchi' }, sources: ['calendar:faro-marco-ponti:2026-11-26', 'scontrino-il-portico.jpg'], confidence: 0.71, autonomy: 'notify', undoableUntil: '2026-12-05T07:10:00+01:00', verified: 'agrees' },
    { id: 'act-faro-margin', companyId: 'faro', at: '2026-11-29T03:05:00+01:00', actor: { kind: 'agent', agent: 'projects' }, kind: 'margin-recalculated', count: 9, sources: ['timesheet', 'sal'], confidence: 0.86, autonomy: 'notify', verified: 'agrees' },
    { id: 'act-faro-hours', companyId: 'faro', at: '2026-11-29T03:20:00+01:00', actor: { kind: 'agent', agent: 'projects' }, kind: 'hours-proposed', count: 18, sources: ['calendario', 'commit', 'ticket'], confidence: 0.9, autonomy: 'notify', undoableUntil: '2026-12-06T03:20:00+01:00', verified: 'agrees' },
    { id: 'act-sette-archi-draft', companyId: 'sette-archi', at: '2026-11-28T15:04:00+01:00', actor: { kind: 'agent', agent: 'shifts' }, kind: 'shifts-drafted', target: { type: 'shift-week', id: '2026-12-01' }, sources: ['disponibilita-intermittenti', 'coperti-previsti'], confidence: 0.89, autonomy: 'suggest', undoableUntil: '2026-12-05T15:04:00+01:00', verified: 'agrees' },
    { id: 'act-altea-sync', companyId: 'altea', at: '2026-11-29T06:00:00+01:00', actor: { kind: 'agent', agent: 'integrations' }, kind: 'sync-completed', count: 4, sources: ['hris-di-gruppo', 'erp-di-gruppo'], confidence: 0.98, autonomy: 'notify', verified: 'agrees' },
    { id: 'act-altea-payroll', companyId: 'altea', at: '2026-11-29T05:55:00+01:00', actor: { kind: 'agent', agent: 'payroll' }, kind: 'payslips-calculated', count: 620, target: { type: 'payroll', id: 'run-altea-2026-11' }, sources: ['hris-di-gruppo'], confidence: 0.95, autonomy: 'suggest', verified: 'agrees' },
  )
  return actions.sort((a, b) => a.at.localeCompare(b.at))
}

const agentActions: AgentAction[] = agentHistory()

/** Decisions already taken in the inbox, and approvals the super agent now closes on its own. */
const inboxStats: Record<CompanyId, { decided: number; automated: number }> = {
  lumen: { decided: 12, automated: 4 },
  faro: { decided: 9, automated: 3 },
  'sette-archi': { decided: 4, automated: 1 },
  altea: { decided: 38, automated: 11 },
}

export {
  absenceSpans,
  collaborationKindOf,
  contractorContracts,
  isContractor,
  addDays,
  agentActions,
  agentIds,
  allDeadlines as deadlines,
  anomalies,
  availability,
  ccnls,
  cents,
  checkLetter,
  companies,
  companyAgents,
  companyOf,
  datesBetween,
  demoNow,
  expenses,
  f24Of,
  firstDay,
  hash,
  hourlyCostOf,
  iban,
  inbox,
  inboxStats,
  incentives,
  invoices,
  lastDay,
  lastOfMonth,
  leaveRequests,
  monthHours,
  monthOf,
  onPayroll,
  owners,
  payDate,
  payMonths,
  payrollRunOf,
  payrollStatus,
  payslipOf,
  payslipsOf,
  plannedShift as plannedShiftOf,
  peopleSideAgents,
  perKilometre,
  projectEntries,
  projects,
  random,
  safetyKinds,
  shiftMinutes,
  shiftSwaps,
  shiftTimes,
  taxCode,
  today,
  toMinutes,
  toTime,
  vatNumber,
  weekday,
  workDay,
  workDays,
  workerOf,
  workers,
}
export type {
  AbsenceKind,
  AbsenceSpan,
  ActionKind,
  Actor,
  AgentAction,
  AgentBasis,
  AgentId,
  Anomaly,
  AnomalyKind,
  AnomalyStatus,
  Autonomy,
  Availability,
  Balances,
  Ccnl,
  CcnlId,
  ClockSource,
  Collaboration,
  CollaborationKind,
  CollaborationMonth,
  Company,
  CompanyAgent,
  CompanyId,
  ContractKind,
  ContractorContract,
  ContractorInvoice,
  Deadline,
  DeadlineKind,
  Department,
  EmployeeContract,
  Entity,
  Expense,
  ExpenseCategory,
  ExpenseLine,
  FeePer,
  ExpenseStatus,
  ExtraDeduction,
  F24,
  HourlyCost,
  InboxItem,
  InboxKind,
  Incentive,
  IncentiveKind,
  LeaveRequest,
  MonthHours,
  PayLine,
  PayMonth,
  PayrollRun,
  PayrollStatus,
  Payslip,
  PayslipLine,
  Project,
  ProjectStatus,
  Punch,
  RiskClass,
  ShiftKind,
  ShiftSwap,
  ShiftTeam,
  Text,
  TimeEntry,
  WorkDay,
  Worker,
  WorkModel,
}
