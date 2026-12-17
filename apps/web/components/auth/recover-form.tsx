"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"

import { useRouter } from "@/i18n/navigation"
import { sendCode } from "@/lib/auth-client"

import { errorKey } from "./auth-errors"
import { AuthCard, AuthNotice, AuthSwitch } from "./auth-parts"
import { savePending } from "./pending-sign-in"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMAIL_ERRORS = new Set(["emptyEmail", "invalidEmail"])

// A11: a lost passkey. The email code proves the address, as a sign-in does; the code page then sends the person to
// the passkey page to make a new one. Like the sign-in page, it never says whether the address has an account.
export function RecoverForm() {
  const t = useTranslations("Auth")
  const locale = useLocale()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function emailCode() {
    setError(null)
    const address = email.trim().toLowerCase()
    if (!address) return setError("emptyEmail")
    if (!EMAIL.test(address)) return setError("invalidEmail")
    setBusy(true)
    const { error: failed } = await sendCode(address, locale)
    if (failed) {
      setBusy(false)
      return setError(errorKey(failed))
    }
    savePending({ flow: "recover", email: address })
    router.push("/sign-in/code")
  }

  const emailError = error !== null && EMAIL_ERRORS.has(error)

  return (
    <AuthCard title={t("recover.title")} description={t("recover.description")}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!busy) void emailCode()
        }}
      >
        <FieldGroup>
          <ol aria-label={t("recover.steps")} className="flex flex-wrap gap-2">
            <li>
              <Badge variant="success">{t("recover.stepCode")}</Badge>
            </li>
            <li>
              <Badge variant="outline">{t("recover.stepPasskey")}</Badge>
            </li>
          </ol>
          {error && !emailError && (
            <AuthNotice tone="error">{t(`errors.${error}`)}</AuthNotice>
          )}
          <Field invalid={emailError}>
            <FieldLabel>{t("signIn.email")}</FieldLabel>
            <Input
              type="email"
              name="email"
              size="lg"
              autoComplete="username"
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
          <Button type="submit" size="lg" pending={busy}>
            <Icon name="mail" />
            {t("recover.send")}
          </Button>
          <AuthSwitch
            question={t("recover.remembered")}
            action={t("recover.back")}
            href="/sign-in"
          />
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
