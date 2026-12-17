"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { isSafeWorkspaceName } from "@eve-super-agent/auth/names"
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
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"

import { useRouter } from "@/i18n/navigation"
import { authClient } from "@/lib/auth-client"
import { slugify } from "@/lib/slug"

import { errorKey } from "./auth-errors"

type Failure = { key: string; vars?: Record<string, string> }

/** The errors about the name: shown under the field, the rest in an alert at the top of the form. */
const NAME_ERRORS = new Set([
  "invalidWorkspaceName",
  "slugInvalid",
  "slugTaken",
])

// For a person who is signed in but has no workspace (the one made at sign-up did not go through): name one, become its
// owner, and make it the session's active one.
export function WorkspaceForm() {
  const t = useTranslations("Auth")
  const router = useRouter()
  const [name, setName] = useState("")
  const [failure, setFailure] = useState<Failure | null>(null)
  const [busy, setBusy] = useState(false)
  const slug = slugify(name)

  async function create() {
    setFailure(null)
    if (!isSafeWorkspaceName(name))
      return setFailure({ key: "invalidWorkspaceName" })
    if (slug.length < 2) return setFailure({ key: "slugInvalid" })
    // Pending until the chat opens; a failure gives the button back.
    const fail = (next: Failure) => {
      setBusy(false)
      setFailure(next)
    }
    setBusy(true)
    try {
      const check = await fetch(
        `/api/workspace-slug?name=${encodeURIComponent(name)}`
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
      const created = await authClient.organization.create({
        name: name.trim(),
        slug,
      })
      if (created.error) return fail({ key: errorKey(created.error) })
      await authClient.organization.setActive({
        organizationId: created.data.id,
      })
      router.replace("/chat")
    } catch {
      fail({ key: "generic" })
    }
  }

  const fieldError = failure !== null && NAME_ERRORS.has(failure.key)
  const message = failure ? t(`errors.${failure.key}`, failure.vars) : null

  return (
    <Card size="lg" phone="bare">
      <CardHeader>
        <CardTitle render={<h1 />}>{t("workspace.title")}</CardTitle>
        <CardDescription>{t("workspace.description")}</CardDescription>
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
            {failure && !fieldError && (
              <Alert variant="destructive" inset live>
                <Icon name="circle-alert" />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            )}
            <Field invalid={fieldError}>
              <FieldLabel>{t("workspace.name")}</FieldLabel>
              <Input
                name="workspace"
                size="lg"
                autoComplete="organization"
                placeholder={t("signUp.workspacePlaceholder")}
                value={name}
                onValueChange={(value) => {
                  setName(value)
                  if (fieldError) setFailure(null)
                }}
              />
              {fieldError ? (
                <FieldError>{message}</FieldError>
              ) : (
                slug && (
                  <FieldDescription>
                    {t("signUp.address", { slug })}
                  </FieldDescription>
                )
              )}
            </Field>
            <Button type="submit" size="lg" pending={busy}>
              {t("workspace.create")}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
