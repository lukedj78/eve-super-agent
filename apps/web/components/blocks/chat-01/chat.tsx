'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@eve-super-agent/ui/components/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@eve-super-agent/ui/components/empty'
import { Message, MessageContent } from '@eve-super-agent/ui/components/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@eve-super-agent/ui/components/message-scroller'
import { Trace, TraceIcon, TraceLine, TraceTitle } from '@eve-super-agent/ui/components/trace'
import { ChatMessageView, StatusIcon, type ChatMessage } from './chat-message'
import { PromptForm } from '../_shared/prompt-form'
import { QuestionCard } from './question-card'
import { respond, suggestions, type Answer, type Mode, type Part } from './responder'

type Status = 'ready' | 'submitted' | 'streaming'

let count = 0
const nextId = () => `m${++count}`

/** The conversation: messages, the reply running now, a question waiting for an answer. */
function Chat({ resetKey }: { resetKey: number }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<Status>('ready')
  const [mode, setMode] = useState<Mode>('quick')
  const running = useRef<AbortController | null>(null)

  // New chat: stop what's running and start over.
  useEffect(() => {
    running.current?.abort()
    setMessages([])
    setStatus('ready')
  }, [resetKey])
  useEffect(() => () => running.current?.abort(), [])

  const setParts = (
    id: string,
    update: (message: Extract<ChatMessage, { role: 'assistant' }>) => Partial<ChatMessage>,
  ) =>
    setMessages((all) =>
      all.map((message) =>
        message.id === id && message.role === 'assistant'
          ? ({ ...message, ...update(message) } as ChatMessage)
          : message,
      ),
    )

  const run = async (id: string, prompt: string, base: Part[], answers?: Answer[]) => {
    running.current?.abort()
    const controller = new AbortController()
    running.current = controller
    setStatus('submitted')
    try {
      for await (const parts of respond(prompt, mode, controller.signal, answers)) {
        setStatus('streaming')
        setParts(id, () => ({ parts: [...base, ...parts], stopped: false }))
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') throw error
      setParts(id, (message) => ({ stopped: true, parts: message.parts }))
    } finally {
      if (running.current === controller) {
        running.current = null
        setStatus('ready')
      }
    }
  }

  const send = (text: string) => {
    const id = nextId()
    setMessages((all) => [
      ...all,
      { id: nextId(), role: 'user', text },
      { id, role: 'assistant', prompt: text, parts: [] },
    ])
    void run(id, text, [])
  }

  const last = messages.at(-1)
  const busy = status !== 'ready'
  const question =
    !busy && last?.role === 'assistant'
      ? last.parts.find(
          (part): part is Extract<Part, { type: 'question' }> => part.type === 'question' && !part.answers,
        )
      : undefined

  const answer = (answers: Answer[]) => {
    if (!last || last.role !== 'assistant' || !question) return
    const parts = last.parts.map((part) => (part === question ? { ...question, answers } : part))
    setParts(last.id, () => ({ parts }))
    void run(last.id, last.prompt, parts, answers)
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {messages.length === 0 ? (
        <div className="grid flex-1 place-items-center p-6">
          <Empty>
            <EmptyHeader>
              <EmptyTitle render={<h3 />}>What can I help with?</EmptyTitle>
              <EmptyDescription>
                Ask the desk assistant about the issue, the archive or the next shoot.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((suggestion) => (
                  <Button key={suggestion.label} variant="outline" size="sm" onClick={() => send(suggestion.prompt)}>
                    {suggestion.label}
                  </Button>
                ))}
              </div>
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <MessageScrollerProvider>
          <MessageScroller className="flex-1">
            <MessageScrollerViewport aria-label="Conversation">
              <MessageScrollerContent className="flex flex-col gap-6 box-border w-full max-w-[42rem] mx-auto p-6 max-md:px-4">
                {messages.map((message) => {
                  const streaming = busy && message.id === last?.id
                  if (message.role === 'assistant' && message.parts.length === 0 && !message.stopped) return null
                  return (
                    <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.role === 'user'}>
                      <ChatMessageView
                        message={message}
                        streaming={streaming}
                        onRetry={
                          !busy && message.id === last?.id && message.role === 'assistant'
                            ? () => {
                                setParts(message.id, () => ({ parts: [], stopped: false }))
                                void run(message.id, message.prompt, [])
                              }
                            : undefined
                        }
                      />
                    </MessageScrollerItem>
                  )
                })}
                {status === 'submitted' && last?.role === 'assistant' && last.parts.length === 0 && (
                  <MessageScrollerItem messageId="thinking">
                    <Message>
                      <MessageContent>
                        <Trace>
                          <TraceLine status="running">
                            <TraceIcon>
                              <StatusIcon status="running" />
                            </TraceIcon>
                            <TraceTitle>Thinking</TraceTitle>
                          </TraceLine>
                        </Trace>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
              {question && <QuestionCard key={question.id} questions={question.questions} onAnswer={answer} />}
            </MessageScrollerViewport>
            <MessageScrollerButton variant="outline" label="Scroll to the latest message" />
          </MessageScroller>
        </MessageScrollerProvider>
      )}
      <div className="flex-none box-border w-full max-w-[42rem] mx-auto pt-0 px-6 pb-6 max-md:px-4 max-md:pb-4">
        <PromptForm
          mode={mode}
          onModeChange={setMode}
          busy={busy}
          onSubmit={send}
          onStop={() => running.current?.abort()}
        />
      </div>
    </div>
  )
}

export { Chat }
