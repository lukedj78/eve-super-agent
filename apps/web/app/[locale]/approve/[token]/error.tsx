"use client"

import { LoginApprovalView } from "@/components/screens/settings/g7-login-approval"

const NONE = {
  site: "",
  account: "",
  reason: "",
  vault: "",
  chat: "",
  requested: "",
  expiresIn: "",
}

export default function LoginApprovalError({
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
  return <LoginApprovalView request={NONE} error={{ digest }} onRetry={retry} />
}
