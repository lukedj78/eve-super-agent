import { useSyncExternalStore } from 'react'

/** A phone's width: the kit's one breakpoint, under Tailwind's `md` (768px). */
export const PHONE = '(max-width: 767.98px)'

/** Whether a media query matches. The server, which can't know, says no. */
function useMedia(query: string, enabled = true) {
  return useSyncExternalStore(
    (change) => {
      if (!enabled) return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', change)
      return () => list.removeEventListener('change', change)
    },
    () => enabled && window.matchMedia(query).matches,
    () => false,
  )
}

/** Whether the screen is a phone's width. */
export function usePhone(enabled = true) {
  return useMedia(PHONE, enabled)
}

/**
 * How a dialog presents (DESIGN.md, «Dialog e drawer»): a sheet from the bottom with its grip at a phone's width,
 * touch or mouse alike, and ui-sdk's `auto` above it (a sheet only on a small touch screen, a centred dialog
 * elsewhere). The SDK's `auto` alone would leave a narrow window with a mouse a centred dialog, unlike the boards.
 */
export function usePhoneSheet(): 'sheet' | 'auto' {
  return usePhone() ? 'sheet' : 'auto'
}
