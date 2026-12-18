"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import type { ScreenError } from "../parts"

// G7 · External login approval (/approve/[token]): a page outside the shell, opened from a link Eve sends, where the
// person lets Eve sign in to a site with a login from their password manager. Follows T22's 1Password approval page
// (server/onepassword/approval-http.ts). Ours: the request says why Eve needs the site and from which chat, the
// password is never on the page (the manager fills it in the browser Eve drives), the link's time left is shown, and
// each answer (approved, denied, expired) ends on its own card instead of a bare line of text.

export type LoginRequest = {
  site: string
  account: string
  reason: string
  vault: string
  /** Where the login comes from: the password manager (default) or the vault kept in Eve (G9). */
  source?: "vault" | "manager"
  chat: string
  requested: string
  /** Time left on the link, written for people ("9 minutes"). */
  expiresIn: string
}

export type LoginApprovalState = "waiting" | "approved" | "denied" | "expired"

export function LoginApprovalView({
  request,
  state = "waiting",
  error,
  onApprove,
  onDeny,
  pending,
  onBackToChat,
  onRetry,
}: {
  request: LoginRequest
  state?: LoginApprovalState
  error?: ScreenError
  onApprove?: () => void
  onDeny?: () => void
  /** The answer being sent. */
  pending?: "approve" | "deny"
  onBackToChat?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.G7")
  if (error)
    return (
      <ApprovalPage>
        <Card size="lg">
          <CardHeader>
            <CardTitle render={<h1 />}>{t("errorTitle")}</CardTitle>
            <CardDescription>
              {error.message ?? t("errorDescription")}
            </CardDescription>
          </CardHeader>
          {error.digest && (
            <CardContent>
              <span className="text-caption text-muted-foreground">
                {t("reference", { digest: error.digest })}
              </span>
            </CardContent>
          )}
          <CardFooter>
            <Button size="lg" className="w-full" onClick={onRetry}>
              <Icon name="refresh-cw" />
              {t("tryAgain")}
            </Button>
          </CardFooter>
        </Card>
      </ApprovalPage>
    )
  if (state !== "waiting")
    return (
      <ApprovalPage>
        <Card size="lg">
          <CardHeader>
            <span className="eyebrow">{t("eyebrow")}</span>
            <CardTitle render={<h1 />}>
              {t(`${state}.title`, { site: request.site })}
            </CardTitle>
            <CardDescription>
              {t(`${state}.description`, { site: request.site })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert
              inset
              variant={
                state === "approved"
                  ? "success"
                  : state === "expired"
                    ? "warning"
                    : "primary"
              }
            >
              <Icon
                name={
                  state === "approved"
                    ? "circle-check"
                    : state === "expired"
                      ? "clock"
                      : "shield-x"
                }
              />
              <AlertTitle>{t(`${state}.note`)}</AlertTitle>
              <AlertDescription>
                {t(`${state}.next`, { chat: request.chat })}
              </AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter>
            <Button
              size="lg"
              variant="outline"
              className="w-full"
              onClick={onBackToChat}
            >
              <Icon name="message-square" />
              {t("backToChat")}
            </Button>
          </CardFooter>
        </Card>
      </ApprovalPage>
    )
  return (
    <ApprovalPage>
      <Card size="lg">
        <CardHeader>
          <span className="eyebrow">{t("eyebrow")}</span>
          <CardTitle render={<h1 />}>
            {t("title", { site: request.site })}
          </CardTitle>
          <CardDescription>{request.reason}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6">
            <dl>
              <dt>{t("site")}</dt>
              <dd className="break-all">{request.site}</dd>
              <dt>{t("account")}</dt>
              <dd className="break-all">{request.account}</dd>
              <dt>{t("login")}</dt>
              <dd>
                {request.source === "vault"
                  ? t("fromEveVault")
                  : t("fromVault", { vault: request.vault })}
              </dd>
              <dt>{t("asked")}</dt>
              <dd>
                {request.chat
                  ? t("askedIn", {
                      when: request.requested,
                      chat: request.chat,
                    })
                  : request.requested}
              </dd>
            </dl>
            <Alert inset variant="primary">
              <Icon name="shield-check" />
              <AlertTitle>{t("neverSeesTitle")}</AlertTitle>
              <AlertDescription>{t("neverSees")}</AlertDescription>
            </Alert>
          </div>
        </CardContent>
        <CardFooter>
          <div className="grid w-full gap-3">
            <div className="flex gap-3 max-sm:flex-col-reverse">
              <Button
                size="lg"
                variant="outline"
                className="flex-1"
                pending={pending === "deny"}
                disabled={pending === "approve"}
                onClick={onDeny}
              >
                {t("deny")}
              </Button>
              <Button
                size="lg"
                className="flex-1"
                pending={pending === "approve"}
                disabled={pending === "deny"}
                onClick={onApprove}
              >
                {t("approve")}
              </Button>
            </div>
            <div className="flex justify-center">
              <Badge variant="secondary">
                <Icon name="clock" />
                {t("expires", { time: request.expiresIn })}
              </Badge>
            </div>
          </div>
        </CardFooter>
      </Card>
    </ApprovalPage>
  )
}

/** The page: Eve's mark over a column of 480px, centred on the page's own ground. */
function ApprovalPage({
  children,
  busy,
}: {
  children: ReactNode
  busy?: boolean
}) {
  return (
    <div
      aria-busy={busy || undefined}
      className="grid min-h-svh place-items-center bg-background px-4 py-10"
    >
      <div className="grid w-full max-w-120 gap-6">
        <div className="flex items-center justify-center gap-2 text-base">
          <Icon name="sparkles" />
          <span>Eve</span>
        </div>
        {children}
      </div>
    </div>
  )
}

/** The shape of the loaded page: the mark, the request's card with its facts, the note and the two answers. */
export function LoginApprovalSkeleton() {
  return (
    <ApprovalPage busy>
      <Card size="lg">
        <div className="grid gap-2">
          <Skeleton shape="line" className="h-3 w-28" />
          <Skeleton shape="line" className="h-6 w-full" />
          <Skeleton shape="line" className="h-3.5 w-4/5" />
        </div>
        <div className="grid gap-6">
          <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="contents">
                <Skeleton shape="line" className="h-3.5 w-16" />
                <Skeleton shape="line" className="h-3.5 w-48 max-w-full" />
              </div>
            ))}
          </div>
          <Skeleton shape="field" className="h-16 w-full" />
        </div>
        <div className="grid gap-3 border-t border-border-muted pt-6">
          <div className="flex gap-3">
            <Skeleton shape="field" className="h-12 flex-1" />
            <Skeleton shape="field" className="h-12 flex-1" />
          </div>
          <Skeleton shape="pill" className="mx-auto h-6 w-40" />
        </div>
      </Card>
    </ApprovalPage>
  )
}
