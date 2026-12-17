"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"

import { Link, useRouter } from "@/i18n/navigation"
import { authClient, sendCode } from "@/lib/auth-client"
import type { Invite } from "@/lib/invite/data"

import { errorKey } from "./auth-errors"
import { AuthCard, AuthNotice, AuthSwitch } from "./auth-parts"
import { joinWorkspace } from "./code-form"
import { savePending } from "./pending-sign-in"

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")

/** The workspace an invitation opens, and who sent it: the line over the invitation's title (A5). */
function InviteFrom({ invite }: { invite: Invite }) {
  const t = useTranslations("Auth")
  return (
    <Item variant="bare">
      <ItemMedia variant="avatar">
        <Avatar size="lg">
          <AvatarFallback>{initials(invite.workspace)}</AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{invite.workspace}</ItemTitle>
        <ItemDescription>
          {t("invite.from", {
            inviter: invite.inviter,
            role: t(`invite.roles.${invite.role}`),
          })}
        </ItemDescription>
      </ItemContent>
    </Item>
  )
}

/**
 * A5 /invite/{id}. Open: the invited address, a name when it has no account yet, and one button that emails a code
 * (or joins at once when that address is already signed in here). Expired, used or unknown: why, and what to do.
 */
export function InviteForm({ invite }: { invite: Invite | null }) {
  const t = useTranslations("Auth")
  const locale = useLocale()
  const router = useRouter()
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!invite || invite.state !== "open") {
    const state = invite?.state ?? "missing"
    return (
      <AuthCard
        title={t(`invite.${state}Title`)}
        lead={invite && <InviteFrom invite={invite} />}
      >
        <FieldGroup>
          <AuthNotice tone={state === "used" ? "warning" : "error"}>
            {t(`invite.${state}`, {
              inviter: invite?.inviter ?? "",
              workspace: invite?.workspace ?? "",
            })}
          </AuthNotice>
          <Button size="lg" variant="outline" render={<Link href="/sign-in" />}>
            {t("invite.toSignIn")}
          </Button>
        </FieldGroup>
      </AuthCard>
    )
  }

  const mine = invite.signedInAs?.toLowerCase() === invite.email.toLowerCase()
  const other = invite.signedInAs !== null && !mine

  async function accept() {
    if (!invite) return
    setError(null)
    if (mine) {
      setBusy(true)
      if (await joinWorkspace(invite.id)) return router.replace("/chat")
      setBusy(false)
      return setError("acceptFailed")
    }
    if (!invite.hasAccount && !name.trim()) return setError("emptyName")
    setBusy(true)
    const { error: failed } = await sendCode(invite.email, locale)
    if (failed) {
      setBusy(false)
      return setError(errorKey(failed))
    }
    savePending({
      flow: "invite",
      email: invite.email,
      invitationId: invite.id,
      ...(invite.hasAccount ? {} : { name: name.trim() }),
    })
    router.push("/sign-in/code")
  }

  async function switchAccount() {
    setBusy(true)
    await authClient.signOut()
    router.refresh()
    setBusy(false)
  }

  const nameError = error === "emptyName" || error === "invalidName"

  return (
    <AuthCard
      title={t("invite.title", { workspace: invite.workspace })}
      lead={<InviteFrom invite={invite} />}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!busy && !other) void accept()
        }}
      >
        <FieldGroup>
          {error && !nameError && (
            <AuthNotice tone="error">
              {t(
                error === "acceptFailed"
                  ? "invite.acceptFailed"
                  : `errors.${error}`,
                {
                  inviter: invite.inviter,
                }
              )}
            </AuthNotice>
          )}
          {other && (
            <AuthNotice tone="warning">
              {t("invite.otherAccount", {
                current: invite.signedInAs ?? "",
                email: invite.email,
              })}
            </AuthNotice>
          )}
          <Field>
            <FieldLabel>{t("invite.email")}</FieldLabel>
            <Input
              type="email"
              name="email"
              size="lg"
              value={invite.email}
              readOnly
            />
            <FieldDescription>{t("invite.emailHint")}</FieldDescription>
          </Field>
          {!invite.hasAccount && !other && (
            <Field invalid={nameError}>
              <FieldLabel>{t("invite.name")}</FieldLabel>
              <Input
                name="name"
                size="lg"
                autoComplete="name"
                value={name}
                onValueChange={(value) => {
                  setName(value)
                  if (nameError) setError(null)
                }}
              />
              {nameError && <FieldError>{t(`errors.${error}`)}</FieldError>}
            </Field>
          )}
          {other ? (
            <Button
              type="button"
              size="lg"
              pending={busy}
              onClick={() => void switchAccount()}
            >
              {t("invite.switchAccount")}
            </Button>
          ) : (
            <Button type="submit" size="lg" pending={busy}>
              {t("invite.accept")}
            </Button>
          )}
          {!invite.signedInAs && (
            <AuthSwitch
              question={t("invite.member")}
              action={t("signUp.signIn")}
              href="/sign-in"
            />
          )}
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
