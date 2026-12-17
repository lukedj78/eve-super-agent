type Question = { message: string; answer: (yes: boolean) => void }

let current: Question | null = null
// The in-page hosts on screen: while one answers the open question, it shows there and the dialog stays shut. A host
// for any question counts in `anyHosts`; one beside a single step, by that step's text in `stepHosts`.
let anyHosts = 0
const stepHosts = new Map<string, number>()
// The bridge reads `data-agent-confirm` up to 200 characters: a host's step is keyed the same way.
const keyOf = (confirm: string) => confirm.trim().slice(0, 200)
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const currentQuestion = () => current
const askedInPage = () => anyHosts > 0 || (current !== null && (stepHosts.get(keyOf(current.message)) ?? 0) > 0)

/**
 * What a page says about one of its `data-agent-confirm` steps beyond the attribute, which the bridge reads only up to
 * 200 characters: the whole question, and a line on who asks and what follows (`code` parts in the monospace face,
 * an action's name). The hosts show it with the question; keyed by the attribute's text.
 */
type ConfirmDetail = { full?: string; detail?: (string | { code: string })[] }
const details = new Map<string, ConfirmDetail>()

/** Describes the step whose `data-agent-confirm` is `confirm`; returns the cleanup that forgets it. */
function describeConfirmation(confirm: string, detail: ConfirmDetail) {
  const key = keyOf(confirm)
  details.set(key, detail)
  emit()
  return () => {
    if (details.get(key) === detail) details.delete(key)
    emit()
  }
}

const detailOf = (message: string | undefined) => (message === undefined ? undefined : details.get(message))

/**
 * Counts an in-page host while it is mounted: for every question, or, given a step's `data-agent-confirm` text, for
 * that step's only. Returns the cleanup that stops counting it.
 */
function addInPageHost(confirm?: string) {
  const key = confirm === undefined ? undefined : keyOf(confirm)
  if (key === undefined) anyHosts += 1
  else stepHosts.set(key, (stepHosts.get(key) ?? 0) + 1)
  emit()
  return () => {
    if (key === undefined) anyHosts -= 1
    else {
      const left = (stepHosts.get(key) ?? 1) - 1
      if (left > 0) stepHosts.set(key, left)
      else stepHosts.delete(key)
    }
    emit()
  }
}

// The dialog hosts mounted, in order: only the first opens, so a page (or a component's example) that mounts a second
// one beside the app's never shows the question twice.
const dialogHosts: symbol[] = []
const firstDialogHost = () => dialogHosts[0] ?? null

/** Counts the dialog host `token` while it is mounted, to compare with `firstDialogHost`; returns the cleanup. */
function addDialogHost(token: symbol) {
  dialogHosts.push(token)
  emit()
  return () => {
    dialogHosts.splice(dialogHosts.indexOf(token), 1)
    emit()
  }
}

/** Whether the open question is the step `confirm` names. */
const asksFor = (question: Question | null, confirm: string) => question !== null && keyOf(question.message) === keyOf(confirm)

function requestConfirmation(
  message: string,
  { signal }: { signal?: AbortSignal } = {},
) {
  return new Promise<boolean>((resolve) => {
    const question: Question = {
      message,
      answer: (yes) => {
        if (current === question) {
          current = null
          emit()
        }
        resolve(yes)
      },
    }
    current?.answer(false)
    current = question
    emit()
    signal?.addEventListener('abort', () => question.answer(false), {
      once: true,
    })
  })
}

export { addDialogHost, addInPageHost, askedInPage, asksFor, currentQuestion, describeConfirmation, detailOf, firstDialogHost, requestConfirmation, subscribe }
export type { ConfirmDetail, Question }
