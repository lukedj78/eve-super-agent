'use client'

// People's data for the blocks inside: one store and one API. A template mounts a PeopleProvider once, for every
// screen, and the state lives in sessionStorage so a reload keeps it; a block on its own gets a PeopleDemo, with a
// store of its own that starts on the company it shows. Pass `api` to use your own server instead of the dataset.
import { useEffect, useState, type ReactNode } from 'react'
import { createPeopleApi, type PeopleApi } from './people-api'
import { PeopleContext } from './people-context'
import type { CompanyId } from './people-data'
import { createPeopleStore, initialState, PEOPLE_STORAGE_KEY, type PeopleStore } from './people-store'

function PeopleProvider({ store: given, api: givenApi, children }: { store?: PeopleStore; api?: PeopleApi; children: ReactNode }) {
  const [store] = useState(() => given ?? createPeopleStore(initialState(), PEOPLE_STORAGE_KEY))
  const [api] = useState(() => givenApi ?? createPeopleApi(store))
  // The saved state loads after the first paint, which the server rendered from the initial state.
  useEffect(() => store.load(), [store])
  return <PeopleContext value={{ store, api }}>{children}</PeopleContext>
}

/** A block on its own: the dataset from the start, on one company, nothing saved. */
function PeopleDemo({ company = 'lumen', children }: { company?: CompanyId; children: ReactNode }) {
  const [store] = useState(() => createPeopleStore(initialState(company)))
  const [api] = useState(() => createPeopleApi(store))
  return <PeopleContext value={{ store, api }}>{children}</PeopleContext>
}

export { PeopleDemo, PeopleProvider }
