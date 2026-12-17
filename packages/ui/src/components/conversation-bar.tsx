'use client'

// The bar of a voice conversation: a visual of the agent (pass an Orb, or any picture), the state in words over
// a live waveform of the microphone, then Mute, an optional keyboard for typed messages, and Start or End. It
// follows the conversation's state and holds no voice provider of its own: connect your provider's session to
// `state`, `onStart`, `onEnd`, `muted` and, for typed messages, `onSendText`. Its words come as `labels`, in the
// page's language. Mute and the keyboard are toggles with fixed names, so an agent finds them in either state.
//
// Adapted from ElevenLabs UI (https://github.com/elevenlabs/ui), MIT License:
// Copyright (c) 2025 Eleven Labs Inc.
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
// documentation files (the "Software"), to deal in the Software without restriction, including without limitation
// the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
// to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above
// copyright notice and this permission notice shall be included in all copies or substantial portions of the
// Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
// LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
// SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
// OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
// DEALINGS IN THE SOFTWARE.
import { type KeyboardEvent, type ReactNode, type Ref, useCallback, useState } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { Button } from '@eve-super-agent/ui/components/button'
import { Card } from '@eve-super-agent/ui/components/card'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { LiveWaveform } from '@eve-super-agent/ui/components/live-waveform'
import { Separator } from '@eve-super-agent/ui/components/separator'
import { Textarea } from '@eve-super-agent/ui/components/textarea'
import { Toggle } from '@eve-super-agent/ui/components/toggle'

type ConversationState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'talking'

type ConversationBarLabels = {
  /** The state in words, under the visual. */
  states: Record<ConversationState, string>
  mute: string
  keyboard: string
  start: string
  end: string
  message: string
  messagePlaceholder: string
  send: string
  /** The waveform's name: live, processing and idle. */
  waveform: { live: string; processing: string; idle: string }
}

const defaultLabels: ConversationBarLabels = {
  states: { idle: 'Ready', connecting: 'Connecting…', listening: 'Listening', thinking: 'Thinking', talking: 'Speaking' },
  mute: 'Mute',
  keyboard: 'Type a message',
  start: 'Start',
  end: 'End',
  message: 'Your message',
  messagePlaceholder: 'Type your message…',
  send: 'Send',
  waveform: { live: 'Your voice', processing: 'Waiting for the agent', idle: 'Microphone off' },
}

type ConversationBarProps = {
  /** What the conversation is doing. The bar follows it and holds no voice provider of its own. */
  state: ConversationState
  muted: boolean
  onMutedChange: (muted: boolean) => void
  /** Pressed while idle. */
  onStart: () => void
  /** Pressed while connecting or connected. */
  onEnd: () => void
  /** When given, a keyboard toggle opens a text box and this receives each message sent. */
  onSendText?: (message: string) => void
  /** Called on each edit of the text box (a provider can use it as a contextual hint). */
  onTextChange?: (value: string) => void
  /** The open microphone stream, for the bar's live waveform. It is never stopped here. */
  mediaStream?: MediaStream | null
  /** The agent's picture at the start of the bar, 32 to 40px: an Orb following the state, an avatar. */
  visual?: ReactNode
  /** The bar's words, in the page's language; English where missing. */
  labels?: Partial<Omit<ConversationBarLabels, 'states' | 'waveform'>> & {
    states?: Partial<ConversationBarLabels['states']>
    waveform?: Partial<ConversationBarLabels['waveform']>
  }
  className?: string
  /** Classes for the waveform's frame. */
  waveformClassName?: string
  ref?: Ref<HTMLDivElement>
}

function ConversationBar({
  state,
  muted,
  onMutedChange,
  onStart,
  onEnd,
  onSendText,
  onTextChange,
  mediaStream,
  visual,
  labels,
  className,
  waveformClassName,
  ref,
}: ConversationBarProps) {
  const words: ConversationBarLabels = {
    ...defaultLabels,
    ...labels,
    states: { ...defaultLabels.states, ...labels?.states },
    waveform: { ...defaultLabels.waveform, ...labels?.waveform },
  }
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [textInput, setTextInput] = useState('')

  const isIdle = state === 'idle'
  const isConnected = state === 'listening' || state === 'thinking' || state === 'talking'
  const showKeyboard = keyboardOpen && onSendText !== undefined

  const handleSendText = useCallback(() => {
    const message = textInput.trim()
    if (!message) return
    onSendText?.(message)
    setTextInput('')
  }, [textInput, onSendText])

  const handleTextChange = useCallback(
    (value: string) => {
      setTextInput(value)
      onTextChange?.(value)
    },
    [onTextChange],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        handleSendText()
      }
    },
    [handleSendText],
  )

  return (
    <div ref={ref} data-slot="conversation-bar" className={cn('flex w-full items-end justify-center p-4', className)}>
      <Card
        className={cn(
          'm-0 w-full gap-0 p-0 shadow-popup transition-[border-radius] duration-[calc(200ms*var(--motion-speed))] motion-reduce:transition-none',
          showKeyboard ? 'rounded-surface!' : 'rounded-pill!',
        )}
      >
        <div className="flex flex-col-reverse">
          <div>
            {showKeyboard && <Separator />}
            <div className="flex items-center justify-between gap-2 p-2">
              <div className="flex min-w-0 items-center gap-3">
                {visual && <div className="size-8 flex-none md:size-10">{visual}</div>}
                <div className={cn('flex min-w-0 flex-col', !visual && 'ps-3')}>
                  <span className="truncate text-sm font-label text-foreground" aria-live="polite">
                    {words.states[state]}
                  </span>
                  <div className={cn('relative h-4 w-[120px] overflow-hidden rounded-sm bg-track', waveformClassName)}>
                    <LiveWaveform
                      key={isIdle ? 'idle' : 'active'}
                      active={isConnected && !muted && Boolean(mediaStream)}
                      processing={state === 'connecting' || state === 'thinking'}
                      mediaStream={mediaStream}
                      labels={words.waveform}
                      barWidth={3}
                      barGap={1}
                      barRadius={4}
                      fadeEdges={true}
                      fadeWidth={24}
                      sensitivity={1.8}
                      smoothingTimeConstant={0.85}
                      height={16}
                      mode="static"
                      className={cn('h-full w-full transition-opacity duration-[calc(300ms*var(--motion-speed))]', isIdle && 'opacity-0')}
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Toggle size="icon" pressed={muted} onPressedChange={onMutedChange} aria-label={words.mute} disabled={!isConnected}>
                  <Icon name={muted ? 'mic-off' : 'mic'} />
                </Toggle>
                {onSendText && (
                  <Toggle size="icon" pressed={keyboardOpen} onPressedChange={setKeyboardOpen} aria-label={words.keyboard} disabled={!isConnected}>
                    <Icon name={keyboardOpen ? 'chevron-down' : 'keyboard'} />
                  </Toggle>
                )}
                <Separator orientation="vertical" className="mx-1 h-6" />
                <Button variant={isIdle ? 'default' : 'destructive'} size="sm" onClick={isIdle ? onStart : onEnd}>
                  <Icon name={isIdle ? 'phone' : 'x'} />
                  {isIdle ? words.start : words.end}
                </Button>
              </div>
            </div>
          </div>

          {onSendText && (
            <div
              className={cn(
                'overflow-hidden transition-[max-height] duration-[calc(300ms*var(--motion-speed))] ease-(--ease-out) motion-reduce:transition-none',
                showKeyboard ? 'max-h-[120px]' : 'max-h-0',
              )}
              inert={!showKeyboard}
            >
              <div className="relative p-2">
                <Textarea
                  value={textInput}
                  onValueChange={handleTextChange}
                  onKeyDown={handleKeyDown}
                  placeholder={words.messagePlaceholder}
                  aria-label={words.message}
                  variant="bare"
                  className="min-h-[100px] resize-none pe-12"
                  disabled={!isConnected}
                />
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={handleSendText}
                  aria-label={words.send}
                  disabled={!textInput.trim() || !isConnected}
                  className="absolute end-3 bottom-3"
                >
                  <Icon name="arrow-up" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}

export { ConversationBar }
export type { ConversationBarLabels, ConversationBarProps, ConversationState }
