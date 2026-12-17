'use client'

// How a People block reaches its data: the context a PeopleProvider or a PeopleDemo fills, the hook that reads the
// demo's state (the company, the changes) with the API, and one that asks the API again whenever the data changes.
import { createContext, use, useEffect, useState, useSyncExternalStore } from 'react'
import type { PeopleApi } from './people-api'
import type { PeopleStore } from './people-store'

const PeopleContext = createContext<{ store: PeopleStore; api: PeopleApi } | null>(null)

function usePeople() {
  const context = use(PeopleContext)
  if (!context) throw new Error('A People block needs a PeopleProvider or a PeopleDemo around it.')
  const { store, api } = context
  const state = useSyncExternalStore(store.subscribe, store.get, store.initial)
  return { state, company: state.company, api, setCompany: store.setCompany, reset: store.reset }
}

/**
 * The answer of an API call, asked again when its key changes, when the company changes or when anyone changes
 * something: every open block follows the company switcher and each other's changes. The last answer stays until
 * the next one comes.
 */
function usePeopleAnswer<T>(key: string, ask: (api: PeopleApi) => Promise<T>) {
  const { api, state } = usePeople()
  const version = `${state.company}|${state.changes.length}|${key}`
  const [answer, setAnswer] = useState<{ version: string; value: T } | null>(null)
  useEffect(() => {
    let live = true
    ask(api).then(
      (value) => live && setAnswer({ version, value }),
      () => live && setAnswer(null),
    )
    return () => {
      live = false
    }
    // The version says when to ask again; the function is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, api])
  return answer?.value
}

export { PeopleContext, usePeople, usePeopleAnswer }
