'use client'

import { useState } from 'react'
import { AgentConfirmHost } from '@/components/agent/confirm'
import { Button } from '@eve-super-agent/ui/components/button'

// The approval as a dialog. `AgentConfirmHost` goes once near the app's root (mounted twice, only the first opens):
// before an agent takes a step marked `data-agent-confirm`, it asks the person, and the step waits for the answer.
// The person's own click goes through as usual.
export default function AgentApproval01() {
  const [status, setStatus] = useState('Issue 12 not sent yet')

  return (
    <div className="grid gap-3 justify-items-start">
      <Button
        data-agent-confirm="Emails Issue 12 to all 4,180 subscribers"
        onClick={() => setStatus('Issue 12 sent to 4,180 subscribers')}
      >
        Send Issue 12
      </Button>
      <p className="muted" role="status">
        {status}
      </p>
      <AgentConfirmHost />
    </div>
  )
}
