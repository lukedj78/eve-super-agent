"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"

import { Link, useRouter } from "@/i18n/navigation"
import { authClient, passkeysSupported, sendCode } from "@/lib/auth-client"

import { errorKey } from "./auth-errors"
import { savePending } from "./pending-sign-in"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** The errors about what was typed: shown under the field, the rest in an alert at the top of the form. */
const EMAIL_ERRORS = new Set(["emptyEmail", "invalidEmail"])

// A1: a passkey first, an email code as the other way. A code request answers the same for every address, so this page
// never says who has an account; a new address goes on to the code page like any other and the account is made there.
export function SignInForm() {
  const t = useTranslations("Auth")
  const locale = useLocale()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<"passkey" | "code" | null>(null)

  async function signInWithPasskey() {
    setError(null)
    if (!passkeysSupported()) return setError("noPasskey")
    setBusy("passkey")
    const { error: failed } = await authClient.signIn.passkey()
    if (failed) {
      setBusy(null)
      return setError(
        failed.status === 400 || failed.status === 401
          ? "noPasskey"
          : "passkeyFailed"
      )
    }
    router.push("/chat")
  }

  async function emailCode() {
    setError(null)
    const address = email.trim().toLowerCase()
    if (!address) return setError("emptyEmail")
    if (!EMAIL.test(address)) return setError("invalidEmail")
    setBusy("code")
    const { error: failed } = await sendCode(address, locale)
    if (failed) {
      setBusy(null)
      return setError(errorKey(failed))
    }
    savePending({ flow: "in", email: address })
    router.push("/sign-in/code")
  }

  const emailError = error !== null && EMAIL_ERRORS.has(error)

  return (
    <Card size="lg" phone="bare">
      <CardHeader>
        <CardTitle render={<h1 />}>{t("signIn.title")}</CardTitle>
        <CardDescription>{t("signIn.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy) void emailCode()
          }}
        >
          <FieldGroup>
            {error && !emailError && (
              <Alert variant="destructive" inset live>
                <Icon name="circle-alert" />
                <AlertDescription>{t(`errors.${error}`)}</AlertDescription>
              </Alert>
            )}
            <Button
              type="button"
              size="lg"
              pending={busy === "passkey"}
              disabled={busy === "code"}
              onClick={() => void signInWithPasskey()}
            >
              <Icon name="key" />
              {t("signIn.passkey")}
            </Button>
            <FieldSeparator>{t("signIn.or")}</FieldSeparator>
            <Field invalid={emailError}>
              <FieldLabel>{t("signIn.email")}</FieldLabel>
              <Input
                type="email"
                name="email"
                size="lg"
                autoComplete="username webauthn"
                inputMode="email"
                placeholder={t("signIn.emailPlaceholder")}
                value={email}
                onValueChange={(value) => {
                  setEmail(value)
                  if (emailError) setError(null)
                }}
              />
              {emailError && <FieldError>{t(`errors.${error}`)}</FieldError>}
            </Field>
            <Button
              type="submit"
              size="lg"
              variant="outline"
              pending={busy === "code"}
              disabled={busy === "passkey"}
            >
              <Icon name="mail" />
              {t("signIn.sendCode")}
            </Button>
            <FieldDescription className="text-center">
              {t("signIn.noAccount")}{" "}
              <Link href="/sign-up" className="underline underline-offset-4">
                {t("signIn.signUp")}
              </Link>
            </FieldDescription>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
