"use client"

import { SharedCopyView } from "@/components/screens/chat/b14-shared-copy"

const NONE = { title: "", sharedBy: "", sharedOn: "", turns: [] }

export default function SharedCopyError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return <SharedCopyView copy={NONE} error={{ digest }} onRetry={retry} />
}
