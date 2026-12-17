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
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Separator,
  SeparatorLabel,
} from "@eve-super-agent/ui/components/separator"

import { Link, useRouter } from "@/i18n/navigation"
import { authClient, passkeysSupported, sendCode } from "@/lib/auth-client"

import { errorKey } from "./auth-errors"
import { savePending } from "./pending-sign-in"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// A1: a passkey first, an email code as the other way. A code request answers the same for every address, so this page
// never says who has an account; a new address goes on to the code page like any other and the account is made there.
export function SignInForm() {
  const t = useTranslations("Auth")
  const locale = useLocale()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)

  async function signInWithPasskey() {
    setError(null)
    if (!passkeysSupported()) return setError("noPasskey")
    const { error: failed } = await authClient.signIn.passkey()
    if (failed)
      return setError(
        failed.status === 400 || failed.status === 401
          ? "noPasskey"
          : "passkeyFailed"
      )
    router.push("/chat")
  }

  async function emailCode() {
    setError(null)
    const address = email.trim().toLowerCase()
    if (!address) return setError("emptyEmail")
    if (!EMAIL.test(address)) return setError("invalidEmail")
    const { error: failed } = await sendCode(address, locale)
    if (failed) return setError(errorKey(failed))
    savePending({ flow: "in", email: address })
    router.push("/sign-in/code")
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("signIn.title")}</CardTitle>
          <CardDescription>{t("signIn.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void emailCode()
            }}
          >
            <FieldGroup>
              <Button type="button" onClick={signInWithPasskey}>
                {t("signIn.passkey")}
              </Button>
              <Separator>
                <SeparatorLabel>{t("signIn.or")}</SeparatorLabel>
              </Separator>
              <Field>
                <FieldLabel>{t("signIn.email")}</FieldLabel>
                <Input
                  type="email"
                  name="email"
                  autoComplete="username webauthn"
                  inputMode="email"
                  placeholder={t("signIn.emailPlaceholder")}
                  value={email}
                  onValueChange={setEmail}
                />
              </Field>
              <Button type="submit" variant="outline">
                {t("signIn.sendCode")}
              </Button>
              <FieldDescription className="text-center">
                {t("signIn.noAccount")}{" "}
                <Link href="/sign-up" className="underline">
                  {t("signIn.signUp")}
                </Link>
              </FieldDescription>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
      {error && (
        <Alert variant="destructive" live>
          <AlertDescription>{t(`errors.${error}`)}</AlertDescription>
        </Alert>
      )}
    </>
  )
}
