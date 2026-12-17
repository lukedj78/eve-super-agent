'use client'

// Three uses of the choice cards with People's data (block-patterns.md, choice-cards-01, all it replaces): where
// severance pay goes (benefits-pension-01), the rental catalogue of devices (devices-catalog-01) and the collective
// agreements of Gruppo Altea (hiring-ccnl-picker-01). The catalogue's products and fees aren't in the dataset and
// live here; the person, the company, the agreements and the severance pay come from the API.
import { useState } from 'react'
import type { IconName } from '@eve-super-agent/ui/components/icon'
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang, type BlockLang } from '../_shared/block-lang'
import { usePeopleAnswer } from '../_shared/people-context'
import { employmentFormats } from '../_shared/employment-format'
import { ccnls, type CcnlId } from '../_shared/people-data'
import type { ExitReason } from '../_shared/people-employment'
import { eurosIn, peopleWords } from '../_shared/people-words'
import { ChoiceCards, type ChoiceOption } from './choice-cards'
import { said } from './uses-words'

const markOf = (name: string) => {
  const trade = name.split(' ').find((word) => !/^agent[ei]?$/i.test(word)) ?? name
  return trade.slice(0, 1).toUpperCase() + trade.slice(1, 2)
}

type Fund = 'company' | 'category' | 'open'

/** Davide Locatelli's severance pay: it stays with the company today; moving it to a fund can't be undone. */
function PensionChoice() {
  const lang = useBlockLang()
  const words = said[lang].pension
  const worker = usePeopleAnswer('pension', (api) => api.getPerson('lumen-davide-locatelli'))
  const [current, setCurrent] = useState<Fund>('company')
  const [chosen, setChosen] = useState<Fund>('company')
  const [done, setDone] = useState(false)
  const label: Record<Fund, string> = { company: words.company, category: words.category, open: words.open }
  const options: ChoiceOption[] | undefined = worker && [
    { value: 'company', title: words.company, description: words.companyNote, badge: current === 'company' ? { label: words.current, tone: 'info' } : undefined, disabled: current !== 'company' },
    { value: 'category', title: words.category, description: words.categoryNote, badge: current === 'category' ? { label: words.current, tone: 'info' } : undefined },
    { value: 'open', title: words.open, description: words.openNote, badge: current === 'open' ? { label: words.current, tone: 'info' } : undefined },
  ]
  return (
    <ChoiceCards
      title={words.title}
      description={worker ? words.description(eurosIn(lang)(worker.balances.tfr)) : undefined}
      options={options}
      value={[chosen]}
      onValueChange={(next) => {
        setChosen((next[0] as Fund | undefined) ?? chosen)
        setDone(false)
      }}
      action={{
        wide: true,
        label: words.change,
        disabled: chosen === current,
        irreversible: current === 'company' ? words.irreversible : undefined,
        confirm: words.confirm(label[chosen]),
        onClick: () => {
          setCurrent(chosen)
          setDone(true)
        },
      }}
      footer={done ? words.changed(label[current]) : words.footer}
    />
  )
}

type Product = { id: keyof (typeof said)['en']['devices']['products']; kind: keyof (typeof said)['en']['devices']['kinds']; icon: IconName; fee: number; uses: (keyof (typeof said)['en']['devices']['uses'])[]; departments: string[] }
const catalogue: Product[] = [
  { id: 'laptop-14', kind: 'laptop', icon: 'monitor', fee: 39, uses: ['office', 'mobile'], departments: ['offices'] },
  { id: 'laptop-15', kind: 'laptop', icon: 'monitor', fee: 45, uses: ['office'], departments: ['quality'] },
  { id: 'phone', kind: 'phone', icon: 'smartphone', fee: 18, uses: ['mobile'], departments: ['offices'] },
  { id: 'tablet', kind: 'tablet', icon: 'tablet', fee: 24, uses: ['production'], departments: ['assembly', 'machining', 'quality'] },
  { id: 'scanner', kind: 'scanner', icon: 'scan-line', fee: 9, uses: ['warehouse'], departments: ['warehouse'] },
  { id: 'monitor', kind: 'monitor', icon: 'monitor', fee: 8, uses: ['admin'], departments: ['offices'] },
]
const countBy = <K extends string>(keys: K[], has: (product: Product, key: K) => boolean) => keys.map((key) => ({ key, count: catalogue.filter((product) => has(product, key)).length }))

/** The rental catalogue, filtered by category and use: one device for Sara Colombo, who starts in Machining. */
function DevicesCatalogue() {
  const lang = useBlockLang()
  const words = said[lang].devices
  const euros = (amount: number) => new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(amount)
  const worker = usePeopleAnswer('devices', (api) => api.getPerson('lumen-sara-colombo'))
  const fees = catalogue.map((product) => product.fee)
  const span: [number, number] = [Math.min(...fees), Math.max(...fees)]
  const [filter, setFilter] = useState<Record<string, string[]>>({})
  const [fee, setFee] = useState<[number, number]>(span)
  const name = worker ? `${worker.first} ${worker.last}` : ''
  const shown = catalogue.filter((product) => (!filter.kind?.length || filter.kind.includes(product.kind)) && (!filter.use?.length || product.uses.some((use) => filter.use?.includes(use))) && product.fee >= fee[0] && product.fee <= fee[1])
  const options: ChoiceOption[] | undefined = worker && shown.map((product) => {
    const text = words.products[product.id]
    return { value: product.id, spec: `${words.kinds[product.kind]} ${text.spec}`, kind: words.kinds[product.kind], title: text.title, description: text.who, price: { amount: euros(product.fee), per: words.perMonth }, note: text.note }
  })
  const kinds = countBy(['laptop', 'phone', 'tablet', 'scanner', 'monitor'] as const, (product, kind) => product.kind === kind)
  const uses = countBy(['office', 'production', 'admin', 'mobile', 'warehouse'] as const, (product, use) => product.uses.includes(use))
  return (
    <ChoiceCards
      title={words.title}
      description={words.description(catalogue.length)}
      layout="grid"
      options={options}
      pick={{
        label: words.assignShort,
        name: (option) => words.assign(option.title, worker?.first ?? ''),
        confirm: (option) => words.confirm(option.title, name),
        onPick: (option) => toast.success(words.assigned(option.title, name)),
      }}
      filters={{
        groups: [
          { id: 'kind', title: words.category, options: kinds.map(({ key, count }) => ({ value: key, label: words.kinds[key], count })) },
          { id: 'use', title: words.use, options: uses.map(({ key, count }) => ({ value: key, label: words.uses[key], count })) },
        ],
        value: filter,
        onChange: (id, value) => setFilter({ ...filter, [id]: value }),
        range: { title: words.fee, min: span[0], max: span[1], value: fee, onChange: setFee, format: { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }, labels: [words.feeFrom, words.feeTo] },
        onReset: () => {
          setFilter({})
          setFee(span)
        },
        resetLabel: words.reset,
      }}
    />
  )
}

const agreementShape = (lang: BlockLang, id: CcnlId) => {
  const ccnl = ccnls[id]
  return said[lang].ccnl.shape(ccnl.months, ccnl.weeklyHours, Object.keys(ccnl.levels).length)
}

/** Gruppo Altea's agreements: one for logistics, one for services, and the payroll engine's gap said where it is. */
function AgreementsChoice() {
  const lang = useBlockLang()
  const words = said[lang].ccnl
  const agent = peopleWords[lang].agent.setup.name
  const company = usePeopleAnswer('agreements', (api) => api.getCompany('altea'))
  const [chosen, setChosen] = useState<string[]>()
  const applied = company ? [...new Set(company.entities.map((entity) => entity.ccnl))] : []
  const value = chosen ?? applied
  const options: ChoiceOption[] | undefined = company && (Object.keys(ccnls) as CcnlId[]).map((id) => {
    const entities = company.entities.filter((entity) => entity.ccnl === id).map((entity) => entity.name.replace(/ S\.r\.l\.$/, ''))
    const logistics = id === 'I100'
    return {
      value: id,
      title: ccnls[id].name[lang],
      description: `${agreementShape(lang, id)} · ${entities.length ? words.appliesTo(entities) : words.notHere}`,
      badge: logistics ? { label: words.recommended } : undefined,
      note: logistics ? `${words.reason}. ${words.engine}.` : undefined,
    }
  })
  return (
    <ChoiceCards
      title={words.title}
      description={words.description}
      multiple
      layout="rows"
      options={options}
      value={value}
      onValueChange={setChosen}
      attribution={{ agent, initials: markOf(agent), confidence: 0.93, verified: true, at: 'footer' }}
    />
  )
}

const exitReasons: ExitReason[] = ['resignation', 'justified-dismissal', 'just-cause', 'term-end', 'mutual']

/** Why an employment ends (R2c): the reason the exit holds is chosen; the others say what they would mean. */
function ExitReasons({ workerId }: { workerId: string }) {
  const lang = useBlockLang()
  const words = said[lang].exitReason
  const f = employmentFormats(lang)
  const answer = usePeopleAnswer(`exit-reason|${workerId}`, async (api) => {
    const [worker, exit] = await Promise.all([api.getPerson(workerId), api.getExit(workerId)])
    return { worker, exit }
  })
  const [chosen, setChosen] = useState<string[]>()
  const exit = answer?.exit
  const first = answer?.worker?.first ?? ''
  const options: ChoiceOption[] | undefined = exit && exitReasons.map((reason) => ({
    value: reason,
    title: words.reasons[reason],
    description: reason === 'resignation' ? words.notes.resignation(first, f.day(exit.sentOn)) : words.notes[reason],
    tag: reason === exit.reason && reason === 'resignation' ? { label: words.startedBy(first), tone: 'info' } : undefined,
    disabled: Boolean(exit.closed) && reason !== exit.reason,
  }))
  return <ChoiceCards title={words.title} description={words.description} layout="bleed" options={options} value={chosen ?? (exit ? [exit.reason] : [])} onValueChange={setChosen} />
}

export { AgreementsChoice, DevicesCatalogue, ExitReasons, PensionChoice }
