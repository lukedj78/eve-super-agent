'use client'

// Use · hiring-ccnl-picker-01 (artboard F1, the right card): the levels of the company's CCNL around the one the
// hiring agent proposes, each with its monthly minimum, and why it proposes it. The CCNL, its levels and the minimums
// come from the dataset; the duties each level covers are in people-hiring.ts.
import { useBlockLang } from '../_shared/block-lang'
import { usePeopleAnswer } from '../_shared/people-context'
import { ccnls } from '../_shared/people-data'
import { metalworkingLevels } from '../_shared/people-hiring'
import { peopleWords } from '../_shared/people-words'
import { formatsIn } from '../_shared/table-columns'
import { ChoiceCards, type ChoiceOption } from './choice-cards'
import { hiringLevelWords } from './hiring-levels-words'

function HireLevels({ value, onValueChange }: { value: string; onValueChange: (level: string) => void }) {
  const lang = useBlockLang()
  const said = hiringLevelWords[lang]
  const agent = peopleWords[lang].agent.hiring.name
  const company = usePeopleAnswer('hire-levels', (api) => api.getCompany('lumen'))
  const agreement = ccnls.C011
  // On a phone, the chosen level and the one on each side of it, as the phone board keeps them.
  const at = metalworkingLevels.findIndex((one) => one.level === value)
  const options: ChoiceOption[] | undefined =
    company &&
    metalworkingLevels.map((one, index) => ({
      value: one.level,
      title: `${one.level} · ${one.name[lang]}`,
      short: `${one.level} · ${said.short[one.level] ?? one.name[lang]}`,
      phone: Math.abs(index - at) <= 1 ? undefined : false,
      price: { amount: formatsIn(lang).euros(agreement.levels[one.level] ?? 0) },
    }))
  return (
    <ChoiceCards
      title={said.title}
      description={said.description(agreement.name[lang], agreement.id)}
      phoneDescription={said.phoneDescription(agreement.name[lang], agreement.id)}
      lead={value === 'C2' ? said.proposed : undefined}
      phoneFooter={false}
      skeleton={{ rows: 5, chosen: 2, phoneRows: 3 }}
      layout="bleed"
      options={options}
      value={[value]}
      onValueChange={(next) => next[0] && onValueChange(next[0])}
      attribution={{ agent, initials: 'As', confidence: 0.9, verified: true, at: 'footer' }}
      footer={said.reason(formatsIn(lang).euros(agreement.levels[value] ?? 0), agreement.months)}
    />
  )
}

export { HireLevels }
