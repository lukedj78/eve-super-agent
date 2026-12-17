"use client"

import { ErrorView } from "@/components/app/error-view"

// J2 inside the shell: the sidebar stays, the panel says what went wrong.
export default function AppError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <ErrorView error={error} retry={retry} />
    </div>
  )
}
