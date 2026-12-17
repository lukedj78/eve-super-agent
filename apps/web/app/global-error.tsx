"use client"

import "@eve-super-agent/ui/lib/ui-agent-fonts"
import "@eve-super-agent/ui/globals.css"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import { IconSetProvider } from "@eve-super-agent/ui/components/icon"

import { SystemPage } from "@/components/app/system-page"
import en from "@/messages/en.json"
import it from "@/messages/it.json"

const MESSAGES = { en: en.System, it: it.System }

const noChange = () => () => {}

function prefersDark() {
  let theme: string | null = null
  try {
    theme = window.localStorage.getItem("theme")
  } catch {
    // Storage blocked: follow the system.
  }
  return (
    theme === "dark" ||
    ((theme === null || theme === "system") &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  )
}

// J2 when even the root layout failed: this file brings its own document, styles, icons and words. The language is
// the address's (/it/...), the theme the one the person chose (next-themes keeps it in localStorage) or the system's.
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const locale = useSyncExternalStore(
    noChange,
    () => (window.location.pathname.startsWith("/it") ? "it" : "en"),
    () => "en" as const
  )
  const dark = useSyncExternalStore(noChange, prefersDark, () => false)
  const t = MESSAGES[locale]
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined
  return (
    <html lang={locale} className={dark ? "dark" : "light"}>
      <body>
        <title>{t.error.title}</title>
        <IconSetProvider set="hugeicons" stroke={1.5}>
          <main className="flex min-h-svh bg-(--page)">
            <SystemPage
              label={t.error.label}
              title={t.error.title}
              description={
                digest
                  ? t.error.descriptionWithReference.replace("{reference}", digest)
                  : t.error.description
              }
              note={
                <Alert variant="warning">
                  <AlertDescription>{t.error.note}</AlertDescription>
                </Alert>
              }
              actions={
                <>
                  <Button onClick={() => retry()}>{t.tryAgain}</Button>
                  <Button variant="outline" render={<Link href={`/${locale}/chat`} />}>
                    {t.goToChat}
                  </Button>
                </>
              }
            />
          </main>
        </IconSetProvider>
      </body>
    </html>
  )
}
