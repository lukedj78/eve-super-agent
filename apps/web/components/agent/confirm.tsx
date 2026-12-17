'use client'

import { useEffect, useState, useSyncExternalStore, type ComponentProps } from 'react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@eve-super-agent/ui/components/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@eve-super-agent/ui/components/alert-dialog'
import { Button } from '@eve-super-agent/ui/components/button'
import { addDialogHost, addInPageHost, askedInPage, asksFor, currentQuestion, detailOf, firstDialogHost, subscribe, type ConfirmDetail } from './confirm-store'

type ConfirmLabels = { title: string; allowIt: string; deny: string; allow: string }

const englishLabels: ConfirmLabels = {
  title: 'An agent is asking',
  allowIt: 'Allow it?',
  deny: 'Don’t allow',
  allow: 'Allow',
}

function useQuestion() {
  return useSyncExternalStore(subscribe, currentQuestion, () => null)
}

/** The line a page added on who asks and what follows, in a quiet box under the question. */
function Detail({ detail }: { detail?: ConfirmDetail['detail'] }) {
  if (!detail) return null
  return (
    <Alert appearance="soft" size="sm">
      <AlertDescription measure="prose">
        {detail.map((part, index) =>
          typeof part === 'string' ? (
            <span key={index}>{part}</span>
          ) : (
            <code key={index} className="font-mono">
              {part.code}
            </code>
          ),
        )}
      </AlertDescription>
    </Alert>
  )
}

/**
 * The approval as a dialog over the page: mount it once near the root. Mounted twice (a component's example beside
 * the app's), only the first opens.
 */
function AgentConfirmHost({ labels = englishLabels }: { labels?: ConfirmLabels } = {}) {
  const question = useQuestion()
  // An in-page host on screen answers instead: the dialog stays shut.
  const inPage = useSyncExternalStore(subscribe, askedInPage, () => false)
  const first = useSyncExternalStore(subscribe, firstDialogHost, () => null)
  const [token] = useState(() => Symbol('dialog host'))
  useEffect(() => addDialogHost(token), [token])
  const described = detailOf(question?.message)

  return (
    <AlertDialog
      open={question !== null && !inPage && first === token}
      onOpenChange={(open, details) => {
        if (!open) question?.answer(details.returnValue === 'confirm')
      }}
    >
      {/* Hidden from the agent, so it can't approve its own request. */}
      <AlertDialogContent data-agent-hidden>
        <AlertDialogHeader>
          <AlertDialogTitle>{labels.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {described?.full ?? question?.message}. {labels.allowIt}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Detail detail={described?.detail} />
        <AlertDialogFooter>
          <AlertDialogCancel>{labels.deny}</AlertDialogCancel>
          <AlertDialogAction>{labels.allow}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

type AgentConfirmInlineProps = Omit<ComponentProps<'div'>, 'children'> & {
  labels?: ConfirmLabels
  /**
   * A fixed question to show as an example (a marketing page, the docs): drawn the same, but nobody can answer it,
   * neither the person nor the agent.
   */
  example?: string
  /**
   * The `data-agent-confirm` text of one step: this host then answers that step only, beside its row or card, and any
   * other question goes to the dialog (or to a host without `confirm`). Without it, the host answers every question.
   */
  confirm?: string
}

/**
 * The approval inside the page, where the board draws it beside the action, instead of a dialog. While it is
 * mounted, the agent's questions show here and `AgentConfirmHost` stays shut; with no question it renders nothing.
 * Same rules as the dialog: only the person answers, since it is hidden from the agent.
 */
function AgentConfirmInline({ labels = englishLabels, example, confirm, ...props }: AgentConfirmInlineProps) {
  const question = useQuestion()
  const live = example === undefined
  useEffect(() => (live ? addInPageHost(confirm) : undefined), [live, confirm])
  const asked = live && (confirm === undefined || asksFor(question, confirm)) ? question : null
  const message = live ? asked?.message : example
  if (message === undefined) return null

  return (
    <Alert live={live} data-agent-hidden inert={!live} {...props}>
      <AlertTitle>{labels.title}</AlertTitle>
      <AlertDescription measure="prose">
        {message}. {labels.allowIt}
      </AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={() => asked?.answer(false)}>
          {labels.deny}
        </Button>
        <Button size="sm" onClick={() => asked?.answer(true)}>
          {labels.allow}
        </Button>
      </AlertAction>
    </Alert>
  )
}

export { AgentConfirmHost, AgentConfirmInline }
export type { AgentConfirmInlineProps, ConfirmLabels }
