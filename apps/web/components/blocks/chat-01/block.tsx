'use client'

import { useState } from 'react'
import { Button } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import type { BlockAgentExample, BlockMeta } from '../types'
import { Chat } from './chat'

const meta: BlockMeta = {
  id: 'chat-01',
  title: 'Chat 01',
  description:
    "A chatbot after shadcn's chatbot template: streaming replies, steps, sources and questions, on the kit's chat parts.",
  category: 'chat',
  height: 760,
}

function Block() {
  const [chat, setChat] = useState(0)
  return (
    <div className="flex flex-col h-svh bg-background text-foreground">
      <header className="flex flex-none items-center justify-between gap-2 py-3 px-6 max-md:px-4">
        <p className="m-0 text-sm font-label">Lanterna desk</p>
        <Button variant="outline" size="sm" onClick={() => setChat((n) => n + 1)}>
          <Icon name="plus" />
          New chat
        </Button>
      </header>
      <Chat resetKey={chat} />
    </div>
  )
}

const agentExamples: BlockAgentExample[] = [
  { id: 'ask-headlines', title: 'Ask for headlines', steps: [{ ref: 'Draft headlines', action: 'press' }] },
  { id: 'plan-cover-shoot', title: 'Plan the cover shoot', steps: [{ ref: 'Plan the cover shoot', action: 'press' }] },
  {
    id: 'type-question-send',
    title: 'Type a question and send it',
    steps: [
      { ref: 'Message', action: 'setValue', args: ['Search the archive for winter stories.'] },
      { ref: 'Send message', action: 'press' },
    ],
  },
  { id: 'switch-thorough-replies', title: 'Switch to thorough replies', steps: [{ ref: 'Mode', action: 'setValue', args: ['Thorough'] }] },
]

export { agentExamples, Block, meta }
