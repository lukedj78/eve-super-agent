import Link from 'next/link'
import type { BlockAgentExample, BlockMeta } from '../types'
import { ForgotPasswordForm } from './forgot-password-form'

const meta: BlockMeta = {
  id: 'forgot-password-01',
  title: 'Forgot password 01',
  description: 'Ask for a link to choose a new password, then wait for it.',
  category: 'account',
  added: '2026-11-18',
  height: 640,
}

function Block() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6">
      <div className="flex w-full max-w-[24rem] flex-col gap-6">
        <Link href="#home" className="inline-flex items-center gap-2 self-center font-label text-foreground no-underline">
          <span className="grid size-6 place-items-center rounded-sm bg-primary text-caption font-label text-primary-foreground" aria-hidden="true">L</span>
          Lanterna
        </Link>
        <ForgotPasswordForm />
      </div>
    </div>
  )
}

const agentExamples: BlockAgentExample[] = [
  {
    id: 'send-link-mara',
    title: 'Send the link to mara@lanterna.press',
    steps: [
      { ref: 'Email', action: 'setValue', args: ['mara@lanterna.press'] },
      { ref: 'Send the link', action: 'press' },
    ],
  },
]

export { agentExamples, Block, meta }
