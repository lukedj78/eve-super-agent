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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"

import { Link, useRouter } from "@/i18n/navigation"
import { sendCode } from "@/lib/auth-client"
import { slugify } from "@/lib/slug"

import { errorKey } from "./auth-errors"
import { savePending } from "./pending-sign-in"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Failure = { key: string; vars?: Record<string, string> }

/** Which field an error is about: shown under it, and the rest in an alert at the top of the form. */
const FIELD_OF: Record<string, "name" | "email" | "workspace" | "terms"> = {
  emptyName: "name",
  invalidName: "name",
  emptyEmail: "email",
  invalidEmail: "email",
  emptyWorkspace: "workspace",
  invalidWorkspaceName: "workspace",
  slugInvalid: "workspace",
  slugTaken: "workspace",
  terms: "terms",
}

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
  const [busy, setBusy] = useState(false)
  const slug = slugify(workspace)

  async function create() {
    setFailure(null)
    const address = email.trim().toLowerCase()
    if (!name.trim()) return setFailure({ key: "emptyName" })
    if (!isSafeDisplayName(name)) return setFailure({ key: "invalidName" })
    if (!address) return setFailure({ key: "emptyEmail" })
    if (!EMAIL.test(address)) return setFailure({ key: "invalidEmail" })
    if (!workspace.trim()) return setFailure({ key: "emptyWorkspace" })
    if (!isSafeWorkspaceName(workspace))
      return setFailure({ key: "invalidWorkspaceName" })
    if (slug.length < 2) return setFailure({ key: "slugInvalid" })
    if (!accepted) return setFailure({ key: "terms" })

    // Pending until the code page opens; a failure gives the button back.
    const fail = (next: Failure) => {
      setBusy(false)
      setFailure(next)
    }
    setBusy(true)
    try {
      const check = await fetch(
        `/api/workspace-slug?name=${encodeURIComponent(workspace)}`
      ).then(
        (res) =>
          res.json() as Promise<{
            available: boolean
            suggestion: string | null
          }>
      )
      if (!check.available) {
        return fail({
          key: "slugTaken",
          vars: { suggestion: check.suggestion ?? `${slug}-2` },
        })
      }

      const { error } = await sendCode(address, locale)
      if (error) return fail({ key: errorKey(error) })
      savePending({
        flow: "up",
        email: address,
        name: name.trim(),
        workspace: { name: workspace.trim(), slug },
      })
      router.push("/sign-in/code")
    } catch {
      fail({ key: "generic" })
    }
  }

  const field = failure ? FIELD_OF[failure.key] : undefined
  const message = failure ? t(`errors.${failure.key}`, failure.vars) : null
  /** Typing in the field an error is about takes the error away. */
  const edit =
    (of: NonNullable<typeof field>, set: (value: string) => void) =>
    (value: string) => {
      set(value)
      if (field === of) setFailure(null)
    }

  return (
    <Card size="lg" phone="bare">
      <CardHeader>
        <CardTitle render={<h1 />}>{t("signUp.title")}</CardTitle>
        <CardDescription>{t("signUp.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy) void create()
          }}
        >
          <FieldGroup>
            {failure && !field && (
              <Alert variant="destructive" inset live>
                <Icon name="circle-alert" />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            )}
            <Field invalid={field === "name"}>
              <FieldLabel>{t("signUp.name")}</FieldLabel>
              <Input
                name="name"
                size="lg"
                autoComplete="name"
                placeholder={t("signUp.namePlaceholder")}
                value={name}
                onValueChange={edit("name", setName)}
              />
              {field === "name" && <FieldError>{message}</FieldError>}
            </Field>
            <Field invalid={field === "email"}>
              <FieldLabel>{t("signUp.email")}</FieldLabel>
              <Input
                type="email"
                name="email"
                size="lg"
                autoComplete="email"
                inputMode="email"
                placeholder={t("signIn.emailPlaceholder")}
                value={email}
                onValueChange={edit("email", setEmail)}
              />
              {field === "email" && <FieldError>{message}</FieldError>}
            </Field>
            <Field invalid={field === "workspace"}>
              <FieldLabel>{t("signUp.workspace")}</FieldLabel>
              <Input
                name="workspace"
                size="lg"
                autoComplete="organization"
                placeholder={t("signUp.workspacePlaceholder")}
                value={workspace}
                onValueChange={edit("workspace", setWorkspace)}
              />
              {field === "workspace" ? (
                <FieldError>{message}</FieldError>
              ) : (
                slug && (
                  <FieldDescription>
                    {t("signUp.address", { slug })}
                  </FieldDescription>
                )
              )}
            </Field>
            <Field orientation="horizontal" invalid={field === "terms"}>
              <Checkbox
                name="terms"
                checked={accepted}
                onCheckedChange={(checked) => {
                  setAccepted(checked === true)
                  if (field === "terms") setFailure(null)
                }}
              />
              <FieldLabel>{t("signUp.terms")}</FieldLabel>
            </Field>
            {field === "terms" && (
              <FieldDescription tone="destructive" role="alert">
                {message}
              </FieldDescription>
            )}
            <Button type="submit" size="lg" pending={busy}>
              {t("signUp.create")}
            </Button>
            <FieldDescription className="text-center">
              {t("signUp.haveAccount")}{" "}
              <Link href="/sign-in" className="underline underline-offset-4">
                {t("signUp.signIn")}
              </Link>
            </FieldDescription>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
