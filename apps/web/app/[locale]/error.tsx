"use client"

import { ErrorView } from "@/components/app/error-view"

// J2 outside the shell (sign-in, the public pages): on the page background.
export default function LocaleError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  return (
    <main className="flex min-h-svh bg-(--page)">
      <ErrorView error={error} retry={retry} />
    </main>
  )
}
