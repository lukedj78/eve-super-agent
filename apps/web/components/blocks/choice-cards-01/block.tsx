'use client'

import type { BlockAgentExample, BlockMeta } from '../types'
import { PeopleDemo } from '../_shared/people-provider'
import { AgreementsChoice, DevicesCatalogue, PensionChoice } from './people-uses'
import { said } from './uses-words'

const meta: BlockMeta = {
  id: 'choice-cards-01',
  title: 'Choice cards 01',
  description: 'Choose among options that explain themselves: cards with a reason, a recommended badge and a price, one or several at a time, filters beside a catalogue, and a warning before a choice that can’t be undone. Shown with three People uses: severance pay, the device catalogue, a group’s agreements.',
  category: 'forms',
  added: '2026-11-29',
  height: 1180,
}

// The catalogue across the top, the two choices under it: Officine Lumen's devices and severance pay, Gruppo Altea's
// collective agreements.
function Block() {
  return (
    <div className="box-border grid w-full gap-4 p-6 max-md:p-4">
      <PeopleDemo company="lumen">
        <DevicesCatalogue />
      </PeopleDemo>
      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,26rem),1fr))] items-start">
        <PeopleDemo company="lumen">
          <PensionChoice />
        </PeopleDemo>
        <PeopleDemo company="altea">
          <AgreementsChoice />
        </PeopleDemo>
      </div>
    </div>
  )
}

const agentExamples: BlockAgentExample[] = [
  {
    id: 'only-tablets',
    title: 'Show only the tablets',
    steps: [{ ref: said.en.devices.category, action: 'setValue', args: [['tablet']] }],
    stepsByLocale: { it: [{ ref: said.it.devices.category, action: 'setValue', args: [['tablet']] }] },
  },
]

export { agentExamples, Block, meta }
