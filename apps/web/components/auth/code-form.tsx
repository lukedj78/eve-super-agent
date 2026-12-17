"use client"

import { useLocale, useTranslations } from "next-intl"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@eve-super-agent/ui/components/input-otp"

import { useRouter } from "@/i18n/navigation"
import {
  authClient,
  LOCALE_HEADER,
  passkeysSupported,
  sendCode,
} from "@/lib/auth-client"

import { errorKey } from "./auth-errors"
import { AuthCard, AuthNotice } from "./auth-parts"
import {
  clearPending,
  type PendingSignIn,
  readPending,
} from "./pending-sign-in"

/** How long before a new code may be asked for, in seconds: Better Auth's own limit is 3 requests per 10 s. */
const RESEND_SECONDS = 45
/** Set once a person skips the passkey offer, so it is not made again on this browser. */
export const PASSKEY_SKIPPED = "eve.passkey-skipped"

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

/** Accepts an invitation for the signed-in person and opens its workspace. False when it no longer works. */
export async function joinWorkspace(invitationId: string): Promise<boolean> {
  const { data, error } = await authClient.organization.acceptInvitation({
    invitationId,
  })
  if (error || !data) return false
  await authClient.organization.setActive({
    organizationId: data.member.organizationId,
  })
  return true
}

// A8: the six digits, verified against the code that was emailed. A new account is made by the first code (with the
// name typed at sign-up); its workspace is created right after, then the person is offered a passkey.
export function CodeForm() {
  const t = useTranslations("Auth")
  const locale = useLocale()
  const router = useRouter()
  // sessionStorage exists on the client only: the page renders empty until it mounts, then reads what the sign-in or
  // sign-up page saved. Read once, so clearing it after a successful code does not send the person back.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  const pending = useMemo<PendingSignIn | null>(
    () => (mounted ? readPending() : null),
    [mounted]
  )
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [wait, setWait] = useState(RESEND_SECONDS)
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null)

  useEffect(() => {
    if (mounted && !pending) router.replace("/sign-in")
  }, [mounted, pending, router])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function verify() {
    if (!pending) return
    // The button stays live (a disabled yellow reads as broken, in the dark theme above all): a short code says why.
    if (code.length !== 6) return setError("incompleteCode")
    setError(null)
    setNotice(null)
    setBusy("verify")
    const { error: failed } = await authClient.signIn.emailOtp({
      email: pending.email,
      otp: code,
      ...((pending.flow === "up" || pending.flow === "invite") && pending.name
        ? { name: pending.name }
        : {}),
      fetchOptions: { headers: { [LOCALE_HEADER]: locale } },
    })
    if (failed) {
      setBusy(null)
      setCode("")
      return setError(errorKey(failed))
    }
    if (pending.flow === "up") {
      const created = await authClient.organization.create({
        name: pending.workspace.name,
        slug: pending.workspace.slug,
      })
      if (created.error) return router.replace("/sign-up/workspace")
    }
    if (pending.flow === "invite") {
      const joined = await joinWorkspace(pending.invitationId)
      // The invitation page says why (expired, cancelled, for another address).
      if (!joined) {
        clearPending()
        return router.replace(`/invite/${pending.invitationId}`)
      }
    }
    clearPending()
    if (pending.flow === "recover") return router.replace("/sign-in/passkey")
    const { data: passkeys } = await authClient.passkey.listUserPasskeys()
    const offer =
      passkeysSupported() &&
      !passkeys?.length &&
      localStorage.getItem(PASSKEY_SKIPPED) !== "1"
    router.replace(offer ? "/sign-in/passkey" : "/chat")
  }

  async function resend() {
    if (!pending || wait > 0) return
    setError(null)
    setBusy("resend")
    const { error: failed } = await sendCode(pending.email, locale)
    setBusy(null)
    if (failed) return setError(errorKey(failed))
    setCode("")
    setWait(RESEND_SECONDS)
    setNotice("resent")
  }

  function useAnotherEmail() {
    clearPending()
    router.push(
      pending?.flow === "up"
        ? "/sign-up"
        : pending?.flow === "invite"
          ? `/invite/${pending.invitationId}`
          : pending?.flow === "recover"
            ? "/sign-in/recover"
            : "/sign-in"
    )
  }

  if (!pending) return null
  const codeError =
    error === "wrongCode" ||
    error === "expiredCode" ||
    error === "incompleteCode"
  return (
    <AuthCard
      title={t("code.title")}
      description={t("code.description", { email: pending.email })}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!busy) void verify()
        }}
      >
        <FieldGroup>
          {error && !codeError && (
            <AuthNotice tone="error">{t(`errors.${error}`)}</AuthNotice>
          )}
          {notice && (
            <AuthNotice tone="success">{t(`code.${notice}`)}</AuthNotice>
          )}
          <Field invalid={codeError}>
            <FieldLabel>{t("code.label")}</FieldLabel>
            <InputOTP
              stretch
              autoFocus
              maxLength={6}
              value={code}
              onValueChange={(value: string) => {
                setCode(value)
                if (codeError) setError(null)
              }}
              aria-invalid={codeError}
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot key={index} index={index} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            {codeError && <FieldError>{t(`errors.${error}`)}</FieldError>}
          </Field>
          <Button type="submit" size="lg" pending={busy === "verify"}>
            {t("code.verify")}
          </Button>
          <Field
            orientation="horizontal"
            className="items-center justify-between"
          >
            {wait > 0 ? (
              <FieldDescription>
                {t("code.resendIn", { time: clock(wait) })}
              </FieldDescription>
            ) : (
              <Button
                type="button"
                variant="link"
                size="inline"
                pending={busy === "resend"}
                onClick={() => void resend()}
              >
                {t("code.resend")}
              </Button>
            )}
            <Button
              type="button"
              variant="link"
              size="inline"
              onClick={useAnotherEmail}
            >
              {t("code.other")}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
