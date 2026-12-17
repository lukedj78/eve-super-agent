import { createAgent, registerTools } from '@ui-sdk/react/agent'
import { createHistory } from '@ui-sdk/react/history'
import { requestConfirmation } from './confirm-store'
// To try it from the console in development: Object.assign(window, { agent })

// Choosing files from the disk stays with the person: a File Input's agent may read and clear them, not add them.
const PERSON_ONLY: Record<string, string[]> = { 'file-input': ['setValue', 'addFiles'] }
// A refusal with a reason: thrown, the message reaches the agent instead of a bare "the app refused".
const refusePersonOnly = (step: { component?: string; action: string; label?: string }) => {
  if (step.component && PERSON_ONLY[step.component]?.includes(step.action)) {
    throw new Error(`Choosing files stays with the person: ask them to add the files to "${step.label ?? step.component}". You can read and clear them.`)
  }
}

const agent = createAgent({
  allow: (step, { signal }) => {
    refusePersonOnly(step)
    return step.confirm ? requestConfirmation(step.confirm, { signal }) : true
  },
})

// The docs playground's own bridge, made here at startup like the main one: a bridge
// made after components mount doesn't see them. The panel sets how it asks a person.
type PlaygroundAsk = (step: Parameters<NonNullable<NonNullable<Parameters<typeof createAgent>[0]>['allow']>>[0], signal: AbortSignal) => boolean | Promise<boolean>
let playgroundAsk: PlaygroundAsk = (step, signal) =>
  step.confirm ? requestConfirmation(step.confirm, { signal }) : true
const playgroundAgent = createAgent({
  allow: (step, { signal }) => {
    refusePersonOnly(step)
    return step.confirm ? playgroundAsk(step, signal) : true
  },
})
const setPlaygroundAsk = (ask: PlaygroundAsk) => {
  playgroundAsk = ask
}

const history = createHistory(agent, {
  keys: ['value', 'checked', 'pressed', 'tasks', 'boxes'],
})

// The bridge's allow already asks the person, so WebMCP steps aren't asked twice.
registerTools(agent, { allow: () => true })

const webmcp =
  typeof document !== 'undefined' &&
  typeof (
    document as Document & {
      modelContext?: { registerTool?: unknown }
    }
  ).modelContext?.registerTool === 'function'

// To try it from the console in development: Object.assign(window, { agent })

export { agent, history, playgroundAgent, setPlaygroundAsk, webmcp }
