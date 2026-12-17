'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { buttonClass } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { MessageFooter } from '@eve-super-agent/ui/components/message'
import { Tooltip, TooltipContent, TooltipTrigger } from '@eve-super-agent/ui/components/tooltip'

function Action({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        className={buttonClass({ variant: 'ghost', size: 'icon-sm' })}
        aria-label={label}
        onClick={onClick}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Copy the reply, and try it again when it's the last one. */
function MessageActions({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])
  return (
    <MessageFooter className="px-0">
      <Action
        label={copied ? 'Copied' : 'Copy reply'}
        onClick={() => {
          navigator.clipboard
            ?.writeText(text)
            .then(() => setCopied(true))
            .catch(() => {})
        }}
      >
        <Icon name={copied ? 'check' : 'copy'} />
      </Action>
      {onRetry && (
        <Action label="Retry" onClick={onRetry}>
          <Icon name="refresh-cw" />
        </Action>
      )}
    </MessageFooter>
  )
}

export { MessageActions }
