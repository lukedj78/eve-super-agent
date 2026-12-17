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
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Input } from "@eve-super-agent/ui/components/input"

import { useRouter } from "@/i18n/navigation"
import { authClient } from "@/lib/auth-client"
import { slugify } from "@/lib/slug"

import { errorKey } from "./auth-errors"

type Failure = { key: string; vars?: Record<string, string> }

// For a person who is signed in but has no workspace (the one made at sign-up did not go through): name one, become its
// owner, and make it the session's active one.
export function WorkspaceForm() {
  const t = useTranslations("Auth")
  const router = useRouter()
  const [name, setName] = useState("")
  const [failure, setFailure] = useState<Failure | null>(null)
  const slug = slugify(name)

  async function create() {
    setFailure(null)
    if (!isSafeWorkspaceName(name))
      return setFailure({ key: "invalidWorkspaceName" })
    if (slug.length < 2) return setFailure({ key: "slugInvalid" })
    const check = await fetch(
      `/api/workspace-slug?name=${encodeURIComponent(name)}`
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
    const created = await authClient.organization.create({
      name: name.trim(),
      slug,
    })
    if (created.error) return setFailure({ key: errorKey(created.error) })
    await authClient.organization.setActive({ organizationId: created.data.id })
    router.replace("/chat")
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("workspace.title")}</CardTitle>
          <CardDescription>{t("workspace.description")}</CardDescription>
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
                <FieldLabel>{t("workspace.name")}</FieldLabel>
                <Input
                  name="workspace"
                  autoComplete="organization"
                  placeholder={t("signUp.workspacePlaceholder")}
                  value={name}
                  onValueChange={setName}
                />
                {slug && (
                  <FieldDescription>
                    {t("signUp.address", { slug })}
                  </FieldDescription>
                )}
              </Field>
              <Button type="submit">{t("workspace.create")}</Button>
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
