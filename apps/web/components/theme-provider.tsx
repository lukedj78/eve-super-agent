"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

import { afterTransitions } from "@/lib/after-transitions"

function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      <ThemeHotkey />
      {children}
    </NextThemesProvider>
  )
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  )
}

function ThemeHotkey() {
  const { resolvedTheme, setTheme } = useTheme()

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) {
        return
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return
      }

      if (event.key.toLowerCase() !== "d") {
        return
      }

      if (isTypingTarget(event.target)) {
        return
      }

      setTheme(resolvedTheme === "dark" ? "light" : "dark")
    }

    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [resolvedTheme, setTheme])

  return null
}

/**
 * The theme a picker shows, and how it changes it. The picker shows the new choice at once and the theme follows when
 * the picker's own motion (a radio's dot sliding, a card's ring moving) has ended: the provider turns transitions off
 * while it swaps the theme (`disableTransitionOnChange`), which would cut that motion off and make the dot jump.
 * `root` is the element the motion runs in, the radio group. Only the latest choice applies.
 */
function useThemeChoice() {
  const { theme, setTheme } = useTheme()
  const [pending, setPending] = React.useState<string | null>(null)
  const latest = React.useRef(0)
  const choose = React.useCallback(
    (next: string, root: Element | null) => {
      const request = ++latest.current
      setPending(next)
      afterTransitions(root, () => {
        if (request !== latest.current) return
        setTheme(next)
        setPending(null)
      })
    },
    [setTheme],
  )
  return [pending ?? theme, choose] as const
}

export { ThemeProvider, useThemeChoice }
