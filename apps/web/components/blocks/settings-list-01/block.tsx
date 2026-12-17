'use client'

import type { BlockAgentExample, BlockMeta } from '../types'
import { PeopleDemo } from '../_shared/people-provider'
import { AccrualsCard, AutomationCard, DeliveryCard, LeavePolicyCard } from './people-uses'
import { said } from './uses-words'

const meta: BlockMeta = {
  id: 'settings-list-01',
  title: 'Settings list 01',
  description: 'Rules and preferences, one a row with its control: a switch, a choice, a number with its unit, a list or a fixed value; they hold at once or wait for Save. Shown with four People uses: the leave policy, the payroll’s automatic runs, payslip delivery, the monthly accruals.',
  category: 'forms',
  added: '2026-11-29',
  height: 1080,
}

// The same list four times, with four of the uses it replaces, all on Officine Lumen: one under the other, as wide as
// a settings page gives them.
function Block() {
  return (
    <div className="box-border mx-auto grid w-full max-w-[72rem] gap-4 p-6 max-md:p-4">
      <PeopleDemo company="lumen">
        <LeavePolicyCard />
        <AutomationCard />
        <DeliveryCard />
        <AccrualsCard />
      </PeopleDemo>
    </div>
  )
}

const agentExamples: BlockAgentExample[] = [
  {
    id: 'deliver-when-approved',
    title: 'Deliver the payslips as soon as they are approved',
    steps: [{ ref: said.en.delivery.when, action: 'setValue', args: ['approved'] }],
    stepsByLocale: { it: [{ ref: said.it.delivery.when, action: 'setValue', args: ['approved'] }] },
  },
]

export { agentExamples, Block, meta }
