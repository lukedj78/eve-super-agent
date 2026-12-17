'use client'

import type { BlockAgentExample, BlockMeta } from '../types'
import { PeopleDemo } from '../_shared/people-provider'
import { F24Approval, GroupApproval, SalariesApproval, ShiftsApproval } from './people-uses'
import { said } from './uses-words'

const meta: BlockMeta = {
  id: 'approval-card-01',
  title: 'Approval card 01',
  description: 'A batch an agent prepared, for a person to check and confirm: figures, the chain of who did what, the summary, the checks, and one action whose approval an agent asks inside the card, with what can’t be undone said first. Shown with four People uses: salaries, the F24, shifts to publish, a group’s payroll.',
  category: 'forms',
  added: '2026-11-29',
  height: 1240,
}

// Officine Lumen's salaries and F24, Trattoria Sette Archi's week of shifts and Gruppo Altea's payroll.
function Block() {
  return (
    <div className="box-border grid w-full gap-4 p-6 grid-cols-[repeat(auto-fit,minmax(min(100%,28rem),1fr))] items-start max-md:p-4">
      <div className="grid gap-4">
        <PeopleDemo company="lumen">
          <SalariesApproval />
          <F24Approval />
        </PeopleDemo>
      </div>
      <div className="grid gap-4">
        <PeopleDemo company="altea">
          <GroupApproval />
        </PeopleDemo>
        <PeopleDemo company="sette-archi">
          <ShiftsApproval />
        </PeopleDemo>
      </div>
    </div>
  )
}

// An agent may prepare the batch; what commits it waits for the person, so the request only sets what to publish.
const agentExamples: BlockAgentExample[] = [
  {
    id: 'weekend-only',
    title: 'Publish only the weekend’s shifts',
    steps: [{ ref: said.en.shifts.scope, action: 'setValue', args: ['weekend'] }],
    stepsByLocale: { it: [{ ref: said.it.shifts.scope, action: 'setValue', args: ['weekend'] }] },
  },
]

export { agentExamples, Block, meta }
