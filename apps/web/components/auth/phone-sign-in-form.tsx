"use client"

import { useTranslations } from "next-intl"
import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
} from "@eve-super-agent/ui/components/code-block"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Spinner } from "@eve-super-agent/ui/components/spinner"

import { Link, useRouter } from "@/i18n/navigation"

import { AuthCard, AuthNotice, AuthSwitch } from "./auth-parts"

// A4: signing in by text, the other way round from a code sent by SMS ("text us first"). The page shows a message to
// send; the person texts it to their own Eve number from the phone they proved (G6); the agent marks the sign-in
// approved and this page, holding the secret only it knows, turns it into its session. Nothing is texted to a number
// typed here, so the page costs nothing and says nothing about who has an account. DESIGN.md, "Pagine di accesso".

export type PhoneSignInStage =
  | { kind: "starting" }
  | { kind: "waiting"; code: string; secondsLeft: number }
  | { kind: "signing"; code: string }
  | { kind: "expired" }
  | { kind: "failed" }
  | { kind: "off" }

/** The words to text: what the agent reads, with the code as the page shows it. */
export const signInMessage = (code: string) => `SIGN IN ${code}`

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

/** How often the page asks whether the text came. */
const POLL_MS = 2000

export function PhoneSignInView({
  stage,
  onOpenMessages,
  onNewCode,
}: Readonly<{
  stage: PhoneSignInStage
  onOpenMessages?: () => void
  onNewCode?: () => void
}>) {
  const t = useTranslations("Auth")
  const code =
    stage.kind === "waiting" || stage.kind === "signing" ? stage.code : null
  const live = stage.kind !== "off"

  return (
    <AuthCard title={t("phone.title")} description={t("phone.description")}>
      <FieldGroup>
        {stage.kind === "expired" && (
          <AuthNotice tone="warning">{t("phone.expired")}</AuthNotice>
        )}
        {stage.kind === "failed" && (
          <AuthNotice tone="error">{t("phone.failed")}</AuthNotice>
        )}
        {stage.kind === "off" && (
          <AuthNotice tone="warning">{t("phone.off")}</AuthNotice>
        )}
        {(stage.kind === "starting" || code) && (
          <Field>
            <FieldLabel>{t("phone.message")}</FieldLabel>
            {code ? (
              <CodeBlock>
                <CodeBlockContent>{signInMessage(code)}</CodeBlockContent>
                <CodeBlockActions shown="always">
                  <CodeBlockCopyButton
                    value={signInMessage(code)}
                    size="xs"
                    showLabel
                    labels={{
                      copy: t("phone.copy"),
                      copied: t("phone.copied"),
                    }}
                  />
                </CodeBlockActions>
              </CodeBlock>
            ) : (
              <Skeleton className="h-12" />
            )}
            {stage.kind === "waiting" && (
              <FieldDescription>
                {t("phone.expires", { time: clock(stage.secondsLeft) })}
              </FieldDescription>
            )}
          </Field>
        )}
        {stage.kind === "off" ? (
          <Button size="lg" variant="outline" render={<Link href="/sign-in" />}>
            {t("phone.back")}
          </Button>
        ) : stage.kind === "expired" || stage.kind === "failed" ? (
          <Button size="lg" onClick={onNewCode}>
            <Icon name="refresh-cw" />
            {stage.kind === "expired" ? t("phone.newCode") : t("phone.retry")}
          </Button>
        ) : (
          <Button
            size="lg"
            pending={stage.kind === "starting" || stage.kind === "signing"}
            onClick={onOpenMessages}
          >
            <Icon name="message-square" />
            {t("phone.open")}
          </Button>
        )}
        {(stage.kind === "waiting" || stage.kind === "signing") && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 text-muted-foreground"
          >
            <Spinner size="text" aria-hidden />
            <FieldDescription>
              {stage.kind === "signing"
                ? t("phone.signing")
                : t("phone.waiting")}
            </FieldDescription>
          </div>
        )}
        {live && <AuthNotice tone="info">{t("phone.provedOnly")}</AuthNotice>}
        {live && (
          <AuthSwitch
            question={t("phone.other")}
            action={t("phone.otherAction")}
            href="/sign-in"
          />
        )}
      </FieldGroup>
    </AuthCard>
  )
}

type Pending = { id: string; secret: string; code: string; expiresAt: number }

async function post<T>(path: string, body: unknown): Promise<T | null> {
  const response = await fetch(`/api/auth/text-sign-in/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
  }).catch(() => null)
  if (!response?.ok) return null
  return (await response.json().catch(() => null)) as T | null
}

export function PhoneSignInForm({ ready }: Readonly<{ ready: boolean }>) {
  const router = useRouter()
  const [stage, setStage] = useState<PhoneSignInStage>(
    ready ? { kind: "starting" } : { kind: "off" }
  )
  const pending = useRef<Pending | null>(null)

  const start = useCallback(async () => {
    setStage({ kind: "starting" })
    const started = await post<{
      id: string
      secret: string
      code: string
      expiresAt: string
    }>("start", {})
    if (!started) {
      pending.current = null
      return setStage({ kind: "failed" })
    }
    const expiresAt = Date.parse(started.expiresAt)
    pending.current = { ...started, expiresAt }
    setStage({
      kind: "waiting",
      code: started.code,
      secondsLeft: Math.max(0, Math.round((expiresAt - Date.now()) / 1000)),
    })
  }, [])

  useEffect(() => {
    if (!ready) return
    // Starting is the page's first request; the result arrives after the first paint, as any fetch on mount.
    const timer = setTimeout(() => void start(), 0)
    return () => clearTimeout(timer)
  }, [ready, start])

  const waiting = stage.kind === "waiting"

  // The countdown, a second at a time, ending in the expired state.
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => {
      const current = pending.current
      if (!current) return
      const left = Math.round((current.expiresAt - Date.now()) / 1000)
      if (left <= 0) {
        pending.current = null
        return setStage({ kind: "expired" })
      }
      setStage((now) =>
        now.kind === "waiting" ? { ...now, secondsLeft: left } : now
      )
    }, 1000)
    return () => clearInterval(timer)
  }, [waiting])

  // Whether the text came: once it has, this browser takes the session and opens the chat.
  useEffect(() => {
    if (!waiting) return
    let stopped = false
    const timer = setInterval(async () => {
      const current = pending.current
      if (!current || stopped) return
      const status = await post<{ state: string }>("status", {
        id: current.id,
        secret: current.secret,
      })
      if (stopped || !status || status.state === "waiting") return
      stopped = true
      if (status.state !== "approved") {
        pending.current = null
        return setStage({ kind: "expired" })
      }
      setStage({ kind: "signing", code: current.code })
      const done = await post<{ ok: boolean }>("finish", {
        id: current.id,
        secret: current.secret,
      })
      pending.current = null
      if (!done?.ok) return setStage({ kind: "expired" })
      router.replace("/chat")
    }, POLL_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [waiting, router])

  return (
    <PhoneSignInView
      stage={stage}
      onNewCode={() => void start()}
      onOpenMessages={() => {
        const current = pending.current
        if (current)
          window.location.assign(
            `sms:?&body=${encodeURIComponent(signInMessage(current.code))}`
          )
      }}
    />
  )
}
