'use client'

import { Bubble, BubbleContent } from '@eve-super-agent/ui/components/bubble'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { Message, MessageContent } from '@eve-super-agent/ui/components/message'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from '@eve-super-agent/ui/components/trace'
import { Typeset } from '@eve-super-agent/ui/components/typography'
import { MessageActions } from './message-actions'
import { plainText, type Part, type TextBlock } from './responder'

type ChatMessage =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; prompt: string; parts: Part[]; stopped?: boolean }

type Step = Extract<Part, { type: 'reasoning' | 'search' | 'question' }>

function StatusIcon({ status }: { status?: 'running' | 'error' }) {
  return <Icon name={status === 'running' ? 'loader-circle' : status === 'error' ? 'circle-alert' : 'circle-check'} />
}

function Text({ blocks }: { blocks: TextBlock[] }) {
  return (
    <Typeset preset="chat">
      {blocks.map((block, index) => {
        switch (block.kind) {
          case 'heading':
            return <h3 key={index}>{block.text}</h3>
          case 'paragraph':
            return <p key={index}>{block.text}</p>
          case 'quote':
            return <blockquote key={index}>{block.text}</blockquote>
          case 'list':
            return (
              <ul key={index}>
                {block.items.map((item, at) => (
                  <li key={at}>{item}</li>
                ))}
              </ul>
            )
          case 'table':
            return (
              <table key={index}>
                <thead>
                  <tr>
                    {block.head.map((cell) => (
                      <th key={cell}>{cell}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row) => (
                    <tr key={row.join()}>
                      {row.map((cell, at) => (
                        <td key={at}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )
        }
      })}
    </Typeset>
  )
}

function StepLine({ step, stopped }: { step: Step; stopped?: boolean }) {
  if (step.type === 'reasoning') {
    const status = step.running ? (stopped ? 'error' : 'running') : undefined
    return (
      <TraceCollapsible defaultOpen={false}>
        <TraceCollapsibleTrigger>
          <TraceLine status={status}>
            <TraceIcon>
              <StatusIcon status={status} />
            </TraceIcon>
            <TraceTitle>{step.running ? (stopped ? 'Stopped thinking' : 'Thinking') : 'Thought'}</TraceTitle>
            {!step.running && <TraceDescription>{step.seconds}s</TraceDescription>}
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>{step.text}</TraceCollapsibleContent>
      </TraceCollapsible>
    )
  }
  if (step.type === 'search') {
    const status = step.running ? 'running' : step.stopped ? 'error' : undefined
    const verb = step.running ? 'Searching' : step.stopped ? 'Stopped searching' : 'Searched'
    return (
      <TraceLine status={status}>
        <TraceIcon>
          <StatusIcon status={status} />
        </TraceIcon>
        <TraceTitle>
          {verb} the archive for “{step.query}”
        </TraceTitle>
      </TraceLine>
    )
  }
  const answers = step.answers ?? []
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <StatusIcon />
          </TraceIcon>
          <TraceTitle>
            Answered {answers.length} {answers.length === 1 ? 'question' : 'questions'}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <dl className="grid gap-2 m-0">
          {answers.map((answer) => (
            <div key={answer.question}>
              <dt className="text-muted-foreground">{answer.question}</dt>
              <dd className="m-0">{answer.answer}</dd>
            </div>
          ))}
        </dl>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function Sources({ items }: { items: { title: string; detail: string }[] }) {
  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <StatusIcon />
            </TraceIcon>
            <TraceTitle>
              Used {items.length} {items.length === 1 ? 'source' : 'sources'}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {items.map((item) => (
              <TraceLine key={item.title}>
                <TraceTitle>{item.title}</TraceTitle>
                <TraceDescription>{item.detail}</TraceDescription>
              </TraceLine>
            ))}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

/** Runs of steps between the texts: each run is one Trace, as in shadcn's template. */
function groupParts(parts: Part[]) {
  return parts.reduce<(Part | Step[])[]>((blocks, part) => {
    const isStep =
      part.type === 'reasoning' || part.type === 'search' || (part.type === 'question' && part.answers !== undefined)
    if (!isStep) {
      if (part.type !== 'question') blocks.push(part)
      return blocks
    }
    const last = blocks.at(-1)
    if (Array.isArray(last)) last.push(part as Step)
    else blocks.push([part as Step])
    return blocks
  }, [])
}

function ChatMessageView({
  message,
  streaming,
  onRetry,
}: {
  message: ChatMessage
  streaming: boolean
  onRetry?: () => void
}) {
  if (message.role === 'user') {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent>{message.text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    )
  }
  const text = plainText(message.parts)
  return (
    <Message align="start">
      <MessageContent>
        {groupParts(message.parts).map((block, index) =>
          Array.isArray(block) ? (
            <Trace key={index}>
              {block.map((step, at) => (
                <StepLine key={at} step={step} stopped={message.stopped} />
              ))}
            </Trace>
          ) : block.type === 'text' ? (
            <Text key={index} blocks={block.blocks} />
          ) : block.type === 'sources' && !streaming ? (
            <Sources key={index} items={block.items} />
          ) : null,
        )}
        {message.stopped && (
          <Trace>
            <TraceLine status="error">
              <TraceIcon>
                <StatusIcon status="error" />
              </TraceIcon>
              <TraceTitle>Stopped</TraceTitle>
            </TraceLine>
          </Trace>
        )}
        {!streaming && text && <MessageActions text={text} onRetry={onRetry} />}
      </MessageContent>
    </Message>
  )
}

export { ChatMessageView, StatusIcon }
export type { ChatMessage }
