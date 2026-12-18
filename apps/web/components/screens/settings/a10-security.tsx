"use client"

import { useFormatter, useNow, useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eve-super-agent/ui/components/empty"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import type { ActionResult } from "@/lib/settings/actions"
import type { PasskeyRow, Security, SessionRow } from "@/lib/settings/data"

import { Loading, ScreenError } from "../screen-parts"
import { SettingsColumn } from "./settings-parts"
import { confirmText } from "@/components/agent/confirm-text"

export type SecurityViewProps = {
  security?: Security | undefined
  error?: boolean
  onRetry?: () => void
  /** False where this browser cannot make a passkey (no WebAuthn): the page says so instead of offering one. */
  passkeysSupported?: boolean
  onAddPasskey?: () => Promise<ActionResult>
  onRenamePasskey?: (id: string, name: string) => Promise<ActionResult>
  onRemovePasskey?: (id: string) => Promise<ActionResult>
  onSignOutSession?: (id: string) => Promise<ActionResult>
  onSignOutOthers?: () => Promise<ActionResult>
}

const done = async (): Promise<ActionResult> => ({ ok: true })

/**
 * A10 /settings/security: the person's passkeys (add, rename, remove), the email code that always works, and the
 * devices where they are signed in (sign one out, or all the others). Removing every passkey is safe: the email code
 * stays on, so nobody locks themselves out here.
 */
export function SecurityView({
  security,
  error,
  onRetry,
  passkeysSupported = true,
  onAddPasskey = done,
  onRenamePasskey = done,
  onRemovePasskey = done,
  onSignOutSession = done,
  onSignOutOthers = done,
}: SecurityViewProps) {
  const t = useTranslations("Settings")
  return (
    <SettingsColumn>
      <PageHeader
        title={t("security.title")}
        description={t("security.description")}
      />
      {error || !security ? (
        <ScreenError onRetry={onRetry} />
      ) : (
        <>
          <PasskeysCard
            passkeys={security.passkeys}
            timezone={security.timezone}
            supported={passkeysSupported}
            onAdd={onAddPasskey}
            onRename={onRenamePasskey}
            onRemove={onRemovePasskey}
          />
          <EmailCodeCard email={security.email} />
          <SessionsCard
            sessions={security.sessions}
            onSignOut={onSignOutSession}
            onSignOutOthers={onSignOutOthers}
          />
        </>
      )}
    </SettingsColumn>
  )
}

/** An error from an action, said inside the card it came from. */
function ActionError({ error }: { error: string | null }) {
  const t = useTranslations("Settings")
  if (!error) return null
  return (
    <Alert variant="destructive" inset live>
      <Icon name="circle-alert" />
      <AlertDescription>{t(`errors.${error}`)}</AlertDescription>
    </Alert>
  )
}

function PasskeysCard({
  passkeys,
  timezone,
  supported,
  onAdd,
  onRename,
  onRemove,
}: {
  passkeys: PasskeyRow[]
  timezone: string | null
  supported: boolean
  onAdd: () => Promise<ActionResult>
  onRename: (id: string, name: string) => Promise<ActionResult>
  onRemove: (id: string) => Promise<ActionResult>
}) {
  const t = useTranslations("Settings")
  const format = useFormatter()
  const [adding, startAdding] = useTransition()
  const [failure, setFailure] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<PasskeyRow | null>(null)

  function add() {
    setFailure(null)
    startAdding(async () => {
      const result = await onAdd()
      if (!result.ok) setFailure(result.error)
    })
  }

  const addButton = (
    <Button pending={adding} onClick={add}>
      <Icon name="plus" />
      {t("security.addPasskey")}
    </Button>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("security.passkeys")}</CardTitle>
        <CardDescription>{t("security.passkeysDescription")}</CardDescription>
        {/* On a phone the action goes under the list, so the line under the title keeps its width. */}
        {supported && passkeys.length > 0 && (
          <CardAction className="max-md:hidden">{addButton}</CardAction>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          {!supported && (
            <Alert variant="warning" inset>
              <Icon name="triangle-alert" />
              <AlertTitle>{t("security.unsupportedTitle")}</AlertTitle>
              <AlertDescription>{t("security.unsupported")}</AlertDescription>
            </Alert>
          )}
          <ActionError error={failure} />
          {passkeys.length === 0 ? (
            <Empty size="sm">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon name="key" />
                </EmptyMedia>
                <EmptyTitle>{t("security.noPasskeys")}</EmptyTitle>
                <EmptyDescription>
                  {t("security.noPasskeysHint")}
                </EmptyDescription>
              </EmptyHeader>
              {supported && <EmptyContent>{addButton}</EmptyContent>}
            </Empty>
          ) : (
            <ItemGroup>
              {passkeys.map((passkey) => (
                <Item key={passkey.id} variant="outline" size="sm">
                  <ItemMedia variant="icon">
                    <Icon name="key" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>
                      {passkey.name || t("security.unnamed")}
                    </ItemTitle>
                    <ItemDescription>
                      {t("security.added", {
                        date: format.dateTime(new Date(passkey.createdAt), {
                          dateStyle: "medium",
                          ...(timezone ? { timeZone: timezone } : {}),
                        }),
                      })}
                      {" · "}
                      {passkey.backedUp
                        ? t("security.synced")
                        : t("security.deviceOnly")}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <PasskeyMenu
                      passkey={passkey}
                      onRename={() => setRenaming(passkey)}
                      onRemove={async () => {
                        setFailure(null)
                        const result = await onRemove(passkey.id)
                        if (!result.ok) setFailure(result.error)
                      }}
                    />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          )}
        </div>
      </CardContent>
      {supported && passkeys.length > 0 && (
        <CardFooter className="md:hidden">{addButton}</CardFooter>
      )}
      <RenameDialog
        passkey={renaming}
        onClose={() => setRenaming(null)}
        onRename={onRename}
      />
    </Card>
  )
}

/** Rename or remove one passkey; removing asks first. */
function PasskeyMenu({
  passkey,
  onRename,
  onRemove,
}: {
  passkey: PasskeyRow
  onRename: () => void
  onRemove: () => Promise<void>
}) {
  const t = useTranslations("Settings")
  const [confirming, setConfirming] = useState(false)
  const name = passkey.name || t("security.unnamed")
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          variant="ghost"
          size="icon"
          aria-label={t("security.passkeyActions", { name })}
        >
          <Icon name="more-horizontal" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={onRename}>
            <Icon name="pencil" />
            {t("security.rename")}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setConfirming(true)}
          >
            <Icon name="trash" />
            {t("security.remove")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("security.removeTitle", { name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("security.removeDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-agent-confirm={confirmText(
                t("security.removeTitle", { name })
              )}
              variant="destructive"
              onClick={onRemove}
            >
              {t("security.remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function RenameDialog({
  passkey,
  onClose,
  onRename,
}: {
  passkey: PasskeyRow | null
  onClose: () => void
  onRename: (id: string, name: string) => Promise<ActionResult>
}) {
  const t = useTranslations("Settings")
  return (
    <Dialog open={passkey !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t("close")} className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("security.renameTitle")}</DialogTitle>
          <DialogDescription>
            {t("security.renameDescription")}
          </DialogDescription>
        </DialogHeader>
        {passkey && (
          // Keyed by the passkey, so the field starts from its name each time the dialog opens.
          <RenameForm
            key={passkey.id}
            passkey={passkey}
            onClose={onClose}
            onRename={onRename}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function RenameForm({
  passkey,
  onClose,
  onRename,
}: {
  passkey: PasskeyRow
  onClose: () => void
  onRename: (id: string, name: string) => Promise<ActionResult>
}) {
  const t = useTranslations("Settings")
  const [name, setName] = useState(passkey.name ?? "")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    const next = name.trim()
    if (!next) return setFailure("passkeyNameRequired")
    startTransition(async () => {
      const result = await onRename(passkey.id, next)
      if (!result.ok) return setFailure(result.error)
      onClose()
    })
  }

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (!pending) save()
      }}
    >
      <Field invalid={failure !== null}>
        <FieldLabel>{t("security.passkeyName")}</FieldLabel>
        <Input
          name="passkey-name"
          value={name}
          maxLength={64}
          autoFocus
          onValueChange={(value) => {
            setName(value)
            setFailure(null)
          }}
        />
        {failure && <FieldError>{t(`errors.${failure}`)}</FieldError>}
      </Field>
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("save")}
        </Button>
      </DialogFooter>
    </form>
  )
}

function EmailCodeCard({ email }: { email: string }) {
  const t = useTranslations("Settings")
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("security.otherMethods")}</CardTitle>
        <CardDescription>
          {t("security.otherMethodsDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Item variant="outline" size="sm">
          <ItemMedia variant="icon">
            <Icon name="mail" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{t("security.emailCode")}</ItemTitle>
            <ItemDescription>{email}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Badge variant="success">{t("security.on")}</Badge>
          </ItemActions>
        </Item>
      </CardContent>
    </Card>
  )
}

/** "Chrome on macOS" from a User-Agent string; the icon a phone or a computer. */
export function describeDevice(agent: string | null): {
  label: string | null
  icon: IconName
} {
  if (!agent) return { label: null, icon: "monitor" }
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /OPR\//.test(agent)
      ? "Opera"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Chrome\//.test(agent)
          ? "Chrome"
          : /Safari\//.test(agent)
            ? "Safari"
            : null
  const system = /iPhone|iPad/.test(agent)
    ? "iOS"
    : /Android/.test(agent)
      ? "Android"
      : /Mac OS X|Macintosh/.test(agent)
        ? "macOS"
        : /Windows/.test(agent)
          ? "Windows"
          : /Linux/.test(agent)
            ? "Linux"
            : null
  const phone = /iPhone|Android.+Mobile|Mobile Safari/.test(agent)
  const label =
    browser && system ? `${browser} · ${system}` : (browser ?? system)
  return { label, icon: phone ? "smartphone" : "monitor" }
}

function SessionsCard({
  sessions,
  onSignOut,
  onSignOutOthers,
}: {
  sessions: SessionRow[]
  onSignOut: (id: string) => Promise<ActionResult>
  onSignOutOthers: () => Promise<ActionResult>
}) {
  const t = useTranslations("Settings")
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const others = sessions.filter((s) => !s.current).length

  async function signOut(id: string) {
    setFailure(null)
    setBusy(id)
    const result = await onSignOut(id)
    setBusy(null)
    if (!result.ok) setFailure(result.error)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("security.sessions")}</CardTitle>
        <CardDescription>{t("security.sessionsDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          <ActionError error={failure} />
          <ItemGroup>
            {sessions.map((session) => {
              const device = describeDevice(session.userAgent)
              return (
                <Item key={session.id} variant="outline" size="sm">
                  <ItemMedia variant="icon">
                    <Icon name={device.icon} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>
                      {device.label ?? t("security.unknownDevice")}
                      {session.current && (
                        <Badge variant="info" size="sm">
                          {t("security.thisDevice")}
                        </Badge>
                      )}
                    </ItemTitle>
                    <ItemDescription>
                      {session.current
                        ? t("security.activeNow")
                        : t("security.lastActive", {
                            when: format.relativeTime(
                              new Date(session.updatedAt),
                              now
                            ),
                          })}
                      {session.ipAddress ? ` · ${session.ipAddress}` : ""}
                    </ItemDescription>
                  </ItemContent>
                  {!session.current && (
                    <ItemActions>
                      <Button
                        variant="outline"
                        size="sm"
                        pending={busy === session.id}
                        onClick={() => void signOut(session.id)}
                      >
                        {t("security.signOut")}
                      </Button>
                    </ItemActions>
                  )}
                </Item>
              )
            })}
          </ItemGroup>
        </div>
      </CardContent>
      {others > 0 && (
        <CardFooter>
          <AlertDialog>
            <AlertDialogTrigger variant="outline">
              {t("security.signOutOthers")}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("security.signOutOthersTitle", { count: others })}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("security.signOutOthersDescription")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async () => {
                    setFailure(null)
                    const result = await onSignOutOthers()
                    if (!result.ok) setFailure(result.error)
                  }}
                >
                  {t("security.signOutOthers")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      )}
    </Card>
  )
}

function RowsSkeleton({ rows }: { rows: number }) {
  return (
    <ItemGroup>
      {Array.from({ length: rows }, (_, i) => (
        <Item key={i} variant="outline" size="sm">
          <ItemMedia>
            <Skeleton shape="tile" className="size-8" />
          </ItemMedia>
          <ItemContent>
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-3.5 w-40" />
              <Skeleton shape="line" className="h-3 w-56 max-w-full" />
            </div>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  )
}

/** The security page while it loads: three cards, their rows as placeholders. */
export function SecuritySkeleton() {
  const t = useTranslations("Settings")
  return (
    <SettingsColumn>
      <PageHeader
        title={t("security.title")}
        description={t("security.description")}
      />
      <Loading>
        {[2, 1, 2].map((rows, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton shape="line" className="h-5 w-36" />
              <Skeleton shape="line" className="h-3.5 w-72" />
            </CardHeader>
            <CardContent>
              <RowsSkeleton rows={rows} />
            </CardContent>
          </Card>
        ))}
      </Loading>
    </SettingsColumn>
  )
}
