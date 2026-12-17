"use client"

import { useLocale, useTranslations } from "next-intl"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  Field,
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

  useEffect(() => {
    if (mounted && !pending) router.replace("/sign-in")
  }, [mounted, pending, router])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function verify() {
    if (!pending || code.length !== 6) return
    setError(null)
    setNotice(null)
    const { error: failed } = await authClient.signIn.emailOtp({
      email: pending.email,
      otp: code,
      ...(pending.flow === "up" ? { name: pending.name } : {}),
      fetchOptions: { headers: { [LOCALE_HEADER]: locale } },
    })
    if (failed) {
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
    clearPending()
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
    const { error: failed } = await sendCode(pending.email, locale)
    if (failed) return setError(errorKey(failed))
    setCode("")
    setWait(RESEND_SECONDS)
    setNotice("resent")
  }

  function useAnotherEmail() {
    clearPending()
    router.push(pending?.flow === "up" ? "/sign-up" : "/sign-in")
  }

  if (!pending) return null
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("code.title")}</CardTitle>
          <CardDescription>
            {t("code.description", { email: pending.email })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void verify()
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel>{t("code.label")}</FieldLabel>
                <InputOTP
                  maxLength={6}
                  value={code}
                  onValueChange={setCode}
                  aria-invalid={
                    error === "wrongCode" || error === "expiredCode"
                  }
                >
                  <InputOTPGroup>
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot key={index} index={index} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </Field>
              <Button type="submit" disabled={code.length !== 6}>
                {t("code.verify")}
              </Button>
              <div className="flex items-center justify-between gap-2 text-sm">
                {wait > 0 ? (
                  <span className="text-muted-foreground">
                    {t("code.resendIn", { time: clock(wait) })}
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="link"
                    size="inline"
                    onClick={resend}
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
              </div>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
      {error && (
        <Alert variant="destructive" live>
          <AlertDescription>{t(`errors.${error}`)}</AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert variant="success" live>
          <AlertDescription>{t(`code.${notice}`)}</AlertDescription>
        </Alert>
      )}
    </>
  )
}
