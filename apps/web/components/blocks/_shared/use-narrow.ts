import { useSyncExternalStore } from 'react'

const NARROW = '(max-width: 767px)'

/**
 * True on a phone, or below `query` when a screen needs more room for its two columns. The server renders the wide
 * page, and the narrow one swaps in once the page runs.
 */
function useNarrow(query = NARROW) {
  const subscribe = (listener: () => void) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', listener)
    return () => list.removeEventListener('change', listener)
  }
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

export { useNarrow }
