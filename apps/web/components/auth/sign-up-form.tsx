"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import {
  isSafeDisplayName,
  isSafeWorkspaceName,
} from "@eve-super-agent/auth/names"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Checkbox } from "@eve-super-agent/ui/components/checkbox"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Input } from "@eve-super-agent/ui/components/input"

import { Link, useRouter } from "@/i18n/navigation"
import { sendCode } from "@/lib/auth-client"
import { slugify } from "@/lib/slug"

import { errorKey } from "./auth-errors"
import { savePending } from "./pending-sign-in"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Failure = { key: string; vars?: Record<string, string> }

// A3: name, email and the workspace that becomes theirs. The account itself is made on the code page, when the first
// code proves the address; this page only checks that the workspace address is free, so a person is never left with an
// account and no workspace.
export function SignUpForm() {
  const t = useTranslations("Auth")
  const locale = useLocale()
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [workspace, setWorkspace] = useState("")
  const [accepted, setAccepted] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const slug = slugify(workspace)

  async function create() {
    setFailure(null)
    const address = email.trim().toLowerCase()
    if (!name.trim() || !workspace.trim() || !address)
      return setFailure({ key: "emptyEmail" })
    if (!EMAIL.test(address)) return setFailure({ key: "invalidEmail" })
    if (!isSafeDisplayName(name)) return setFailure({ key: "invalidName" })
    if (!isSafeWorkspaceName(workspace))
      return setFailure({ key: "invalidWorkspaceName" })
    if (slug.length < 2) return setFailure({ key: "slugInvalid" })
    if (!accepted) return setFailure({ key: "terms" })

    const check = await fetch(
      `/api/workspace-slug?name=${encodeURIComponent(workspace)}`
    ).then(
      (res) =>
        res.json() as Promise<{ available: boolean; suggestion: string | null }>
    )
    if (!check.available) {
      return setFailure({
        key: "slugTaken",
        vars: { suggestion: check.suggestion ?? `${slug}-2` },
      })
    }

    const { error } = await sendCode(address, locale)
    if (error) return setFailure({ key: errorKey(error) })
    savePending({
      flow: "up",
      email: address,
      name: name.trim(),
      workspace: { name: workspace.trim(), slug },
    })
    router.push("/sign-in/code")
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("signUp.title")}</CardTitle>
          <CardDescription>{t("signUp.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void create()
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel>{t("signUp.name")}</FieldLabel>
                <Input
                  name="name"
                  autoComplete="name"
                  placeholder={t("signUp.namePlaceholder")}
                  value={name}
                  onValueChange={setName}
                />
              </Field>
              <Field>
                <FieldLabel>{t("signUp.email")}</FieldLabel>
                <Input
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder={t("signIn.emailPlaceholder")}
                  value={email}
                  onValueChange={setEmail}
                />
              </Field>
              <Field>
                <FieldLabel>{t("signUp.workspace")}</FieldLabel>
                <Input
                  name="workspace"
                  autoComplete="organization"
                  placeholder={t("signUp.workspacePlaceholder")}
                  value={workspace}
                  onValueChange={setWorkspace}
                />
                {slug && (
                  <FieldDescription>
                    {t("signUp.address", { slug })}
                  </FieldDescription>
                )}
              </Field>
              <Field orientation="horizontal">
                <Checkbox
                  name="terms"
                  checked={accepted}
                  onCheckedChange={(checked) => setAccepted(checked === true)}
                />
                <FieldLabel>{t("signUp.terms")}</FieldLabel>
              </Field>
              <Button type="submit">{t("signUp.create")}</Button>
              <FieldDescription className="text-center">
                {t("signUp.haveAccount")}{" "}
                <Link href="/sign-in" className="underline">
                  {t("signUp.signIn")}
                </Link>
              </FieldDescription>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
      {failure && (
        <Alert variant="destructive" live>
          <AlertDescription>
            {t(`errors.${failure.key}`, failure.vars)}
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}
