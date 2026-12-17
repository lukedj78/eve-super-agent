'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@eve-super-agent/ui/components/input-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@eve-super-agent/ui/components/select'

type PromptMode<M extends string> = { value: M; label: string }

// The chat's own modes; another page passes its own, or none.
const chatModes: PromptMode<string>[] = [
  { value: 'quick', label: 'Quick' },
  { value: 'thorough', label: 'Thorough' },
]

/**
 * The message field, with an optional mode, and Send that turns into Stop while a reply runs. Shared by chat-01 and
 * Milan Studio's agent; the names default to chat-01's.
 */
function PromptForm<M extends string = string>({
  mode,
  modes = chatModes as PromptMode<M>[],
  onModeChange,
  busy,
  onSubmit,
  onStop,
  label = 'Message',
  placeholder = 'Send a message…',
  sendLabel = 'Send message',
  stopLabel = 'Stop generating',
  modeLabel = 'Mode',
  footer,
  initialValue = '',
}: {
  mode?: M
  modes?: PromptMode<M>[]
  onModeChange?: (mode: M) => void
  busy: boolean
  onSubmit: (text: string) => void
  onStop: () => void
  label?: string
  placeholder?: string
  sendLabel?: string
  stopLabel?: string
  modeLabel?: string
  /** Beside the send button, under the text: what the message will be allowed to do, a limit… */
  footer?: ReactNode
  /** Text to start from (a sentence to finish); give the form a new key to put another. */
  initialValue?: string
}) {
  const [input, setInput] = useState(initialValue)
  const send = (event?: FormEvent) => {
    event?.preventDefault()
    const text = input.trim()
    if (!text || busy) return
    onSubmit(text)
    setInput('')
  }
  return (
    <form onSubmit={send}>
      <InputGroup>
        <InputGroupTextarea
          aria-label={label}
          placeholder={placeholder}
          rows={2}
          value={input}
          onValueChange={setInput}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              send()
            }
          }}
        />
        <InputGroupAddon align="block-end">
          {footer}
          {mode !== undefined && onModeChange && (
            <Select items={modes} value={mode} onValueChange={(next) => typeof next === 'string' && onModeChange(next as M)}>
              <SelectTrigger aria-label={modeLabel} className="w-auto min-w-[8rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {modes.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {busy ? (
            <InputGroupButton
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label={stopLabel}
              className="ms-auto"
              onClick={onStop}
            >
              <Icon name="square" />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              aria-label={sendLabel}
              className="ms-auto"
              disabled={!input.trim()}
            >
              <Icon name="arrow-up" />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}

export { PromptForm }
export type { PromptMode }
