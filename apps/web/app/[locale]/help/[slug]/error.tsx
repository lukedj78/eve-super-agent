"use client"

import { CustomerChatError } from "@/components/screens/channels/i9-customer-chat"

export default function CustomerChatPageError({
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
  return <CustomerChatError digest={digest} onRetry={retry} />
}
