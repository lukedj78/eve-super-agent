"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import { Link } from "@/i18n/navigation"

import { ComposerShape } from "./conversation"

// B11 · Setup-blocker state (US-5): the workspace cannot chat yet (no model provider, no key, the agent not deployed),
// so the new chat shows why, who can fix it and where, above a composer that is off. Follows T2, T3, T4, T21 and T25
// (a setup check before the first message). Ours: the reason is said in the person's words, never the missing
// variable; an admin gets the one action that fixes it (the yellow, since nothing else on the page can be done), a
// member is told who to ask; the greeting stays, so the page reads as the chat it will be.

export type SetupBlocker = {
  workspace: string
  admin: string
}

export function SetupBlockerView({
  blocker,
  role = "admin",
  onOpenSetup,
}: {
  blocker: SetupBlocker
  /** An admin can fix it; a member is told who can. */
  role?: "admin" | "member"
  onOpenSetup?: () => void
}) {
  const t = useTranslations("Screens.B11")
  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col justify-end gap-6 px-4 pt-6 pb-4 md:justify-center md:px-6 md:pb-6">
      <div className="grid gap-2 text-center">
        <h1 className="m-0 font-heading text-heading-sm">{t("greeting")}</h1>
        <p className="m-0 text-sm text-muted-foreground">{t("hint")}</p>
      </div>
      <SetupBlockerAlert
        blocker={blocker}
        role={role}
        onOpenSetup={onOpenSetup}
      />
      <ComposerShape disabled placeholder={t("placeholder")} />
    </div>
  )
}

/**
 * The blocker alone, for the live new chat. `reason`: the board's case, no AI provider, or the agent service that
 * does not answer its health check.
 */
export function SetupBlockerAlert({
  blocker,
  role = "admin",
  reason = "provider",
  onOpenSetup,
  setupHref,
}: {
  blocker: SetupBlocker
  role?: "admin" | "member"
  reason?: "provider" | "agent"
  onOpenSetup?: (() => void) | undefined
  /** The live chat links to the setup page instead. */
  setupHref?: string | undefined
}) {
  const t = useTranslations("Screens.B11")
  return (
    <Alert variant="warning" appearance="soft-headline">
      <Icon name="triangle-alert" />
      <AlertTitle>{t("title")}</AlertTitle>
      <AlertDescription>
        {role === "admin"
          ? t(reason === "agent" ? "adminAgent" : "adminDescription", {
              workspace: blocker.workspace,
            })
          : t(reason === "agent" ? "memberAgent" : "memberDescription", {
              workspace: blocker.workspace,
              admin: blocker.admin,
            })}
      </AlertDescription>
      {role === "admin" && (
        <AlertAction>
          <Button
            size="sm"
            onClick={onOpenSetup}
            {...(setupHref ? { render: <Link href={setupHref} /> } : {})}
          >
            <Icon name="settings" />
            {t(reason === "agent" ? "checkSetup" : "openSetup")}
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}
