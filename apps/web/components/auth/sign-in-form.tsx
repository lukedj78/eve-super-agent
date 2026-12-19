"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Field,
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
import { AuthCard, AuthNotice, AuthSwitch } from "./auth-parts"
import { savePending } from "./pending-sign-in"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** The errors about what was typed: shown under the field, the rest in an alert at the top of the form. */
const EMAIL_ERRORS = new Set(["emptyEmail", "invalidEmail"])

// A1: a passkey first, an email code as the other way. A code request answers the same for every address, so this page
// never says who has an account; a new address goes on to the code page like any other and the account is made there.
export function SignInForm({ phone = false }: Readonly<{ phone?: boolean }>) {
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
    <AuthCard
      title={t("signIn.title")}
      description={t(phone ? "signIn.descriptionPhone" : "signIn.description")}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!busy) void emailCode()
        }}
      >
        <FieldGroup>
          {error && !emailError && (
            <AuthNotice tone="error">{t(`errors.${error}`)}</AuthNotice>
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
          {(error === "noPasskey" || error === "passkeyFailed") && (
            // A11's way in: offered only once a passkey did not work, so the page stays as its board draws it.
            <AuthSwitch
              question={t("recover.link")}
              action={t("recover.linkAction")}
              href="/sign-in/recover"
            />
          )}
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
          {phone && (
            <Button
              size="lg"
              variant="outline"
              disabled={busy !== null}
              render={<Link href="/sign-in/phone" />}
            >
              <Icon name="smartphone" />
              {t("signIn.phone")}
            </Button>
          )}
          <AuthSwitch
            question={t("signIn.noAccount")}
            action={t("signIn.signUp")}
            href="/sign-up"
          />
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
