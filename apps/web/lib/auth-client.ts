"use client"

import { passkeyClient } from "@better-auth/passkey/client"
import { emailOTPClient, organizationClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

/**
 * Same-origin client: the API lives at /api/auth on this app. No passwords: a passkey, or a six-digit code by email.
 * A person's workspaces (tenants) are Better Auth organizations.
 */
export const authClient = createAuthClient({
  plugins: [emailOTPClient(), passkeyClient(), organizationClient()],
})

/** The header that tells the server the page's language, so the code email matches it (@eve-super-agent/auth). */
export const LOCALE_HEADER = "x-eve-locale"

/** True where the browser can make and use a passkey at all (WebAuthn). */
export function passkeysSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function"
  )
}

/** Asks Better Auth to email a sign-in code, in the page's language. */
export function sendCode(email: string, locale: string) {
  return authClient.emailOtp.sendVerificationOtp({
    email,
    type: "sign-in",
    fetchOptions: { headers: { [LOCALE_HEADER]: locale } },
  })
}
