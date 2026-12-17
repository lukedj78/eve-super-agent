import type { BlockMeta } from '../types'
import { SignupForm } from './signup-form'

const meta: BlockMeta = {
  id: 'signup-01',
  title: 'Signup 01',
  description: 'A simple signup form in a card.',
  category: 'signup',
  height: 820,
}

function Block() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6">
      <div className="flex w-full max-w-[24rem] flex-col gap-6">
        <SignupForm />
      </div>
    </div>
  )
}

export { Block, meta }
