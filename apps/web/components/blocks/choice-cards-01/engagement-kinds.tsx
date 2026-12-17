'use client'

// Use · a new engagement's kind (artboard R3n, «1 · Che tipo di collaborazione è?»): nine kinds of collaborator,
// each with what it brings (invoice or receipt, payroll, notices); contract, notices and the month's accounts follow
// the choice.
import type { IconName } from '@eve-super-agent/ui/components/icon'
import { useBlockLang } from '../_shared/block-lang'
import { ChoiceCards } from './choice-cards'
import { engageKindsWords } from './uses-words'

type Kind = keyof (typeof engageKindsWords)['en']['kinds']
const icons: Record<Kind, IconName> = {
  vat: 'receipt',
  occasional: 'calendar',
  coordinated: 'users',
  director: 'briefcase',
  'sales-agent': 'trending-up',
  performer: 'film',
  'agency-worker': 'warehouse',
  intern: 'graduation-cap',
  other: 'more-horizontal',
}

function EngagementKinds({ value, onValueChange }: { value: Kind; onValueChange: (kind: Kind) => void }) {
  const words = engageKindsWords[useBlockLang()]
  const kinds = Object.keys(icons) as Kind[]
  return (
    <ChoiceCards
      title={words.title}
      description={words.description}
      layout="cards"
      options={kinds.map((kind) => ({ value: kind, title: words.kinds[kind].title, description: words.kinds[kind].detail, icon: icons[kind] }))}
      value={[value]}
      onValueChange={(next) => next[0] && onValueChange(next[0] as Kind)}
    />
  )
}

export { EngagementKinds }
export type { Kind as EngagementKind }
