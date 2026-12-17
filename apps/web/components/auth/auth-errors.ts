// Better Auth answers with { code, message, status }. The screens say it in the page's language, by code.
type AuthError =
  | {
      code?: string | undefined
      status?: number | undefined
      message?: string | undefined
    }
  | null
  | undefined

/** The `Auth.errors` message key for an error from Better Auth. */
export function errorKey(error: AuthError): string {
  switch (error?.code) {
    case "INVALID_OTP":
      return "wrongCode"
    case "OTP_EXPIRED":
      return "expiredCode"
    case "TOO_MANY_ATTEMPTS":
      return "tooMany"
    case "INVITE_ONLY":
      return "inviteOnly"
    case "INVALID_NAME":
      return "invalidName"
    case "INVALID_EMAIL":
      return "invalidEmail"
    case "INVALID_WORKSPACE_NAME":
      return "invalidWorkspaceName"
    case "CODE_ALREADY_SENT":
      return "codeAlreadySent"
    case "ORGANIZATION_SLUG_ALREADY_TAKEN":
      return "slugTaken"
  }
  if (error?.status === 429) return "tooManyRequests"
  return "generic"
}
