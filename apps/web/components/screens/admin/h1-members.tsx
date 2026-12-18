"use client"

import { useFormatter, useNow, useTranslations } from "next-intl"
import { useState, useTransition, type ReactNode } from "react"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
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
  DropdownMenuSeparator,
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eve-super-agent/ui/components/tabs"

import type { InvitationRow, MemberRow, Members, Role } from "@/lib/admin/data"
import type { ActionResult } from "@/lib/settings/actions"

import { Loading, ScreenError } from "../screen-parts"
import { confirmText } from "@/components/agent/confirm-text"

type Act = (id: string) => Promise<ActionResult>

export type MembersViewProps = {
  members?: Members | undefined
  error?: boolean
  onRetry?: () => void
  onInvite?: (input: { email: string; role: string }) => Promise<ActionResult>
  onResend?: Act
  onCancelInvitation?: Act
  onChangeRole?: (memberId: string, role: string) => Promise<ActionResult>
  onRemove?: Act
}

const ok = async (): Promise<ActionResult> => ({ ok: true })

/**
 * H1 /admin/members: everyone in the workspace, and the people invited who have not joined yet, in one list; the open
 * invitations on their own tab, to resend or cancel; what each role can do on a third. Owners and admins invite,
 * change a role and remove someone; members see the lists only. Nobody changes an owner here, nor themselves.
 */
export function MembersView({
  members,
  error,
  onRetry,
  onInvite = ok,
  onResend = ok,
  onCancelInvitation = ok,
  onChangeRole = ok,
  onRemove = ok,
}: MembersViewProps) {
  const t = useTranslations("Admin")
  const [inviting, setInviting] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [removing, setRemoving] = useState<MemberRow | null>(null)
  const [, startTransition] = useTransition()
  const manages =
    members?.viewerRole === "owner" || members?.viewerRole === "admin"

  const run = (action: () => Promise<ActionResult>, said?: string) => {
    setFailure(null)
    setNotice(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
      else if (said) setNotice(said)
    })
  }

  const invitationMenu = (row: InvitationRow) =>
    manages && (
      <RowMenu label={t("invitations.actionsFor", { email: row.email })}>
        <DropdownMenuItem
          onClick={() =>
            run(
              () => onResend(row.id),
              t("invitations.resent", { email: row.email })
            )
          }
        >
          <Icon name="send" />
          {t("invitations.resend")}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          data-agent-confirm={confirmText(
            t("invitations.cancelConfirm", { email: row.email })
          )}
          onClick={() => run(() => onCancelInvitation(row.id))}
        >
          <Icon name="x" />
          {t("invitations.cancel")}
        </DropdownMenuItem>
      </RowMenu>
    )

  const memberMenu = (row: MemberRow) =>
    manages &&
    !row.you &&
    row.role !== "owner" && (
      <RowMenu label={t("members.actionsFor", { name: row.name })}>
        <DropdownMenuItem
          onClick={() =>
            run(() =>
              onChangeRole(row.id, row.role === "member" ? "admin" : "member")
            )
          }
        >
          <Icon name={row.role === "member" ? "shield-check" : "user"} />
          {row.role === "member"
            ? t("members.makeAdmin")
            : t("members.makeMember")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setRemoving(row)}
        >
          <Icon name="user-x" />
          {t("members.remove")}
        </DropdownMenuItem>
      </RowMenu>
    )

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t("members.title")}
        description={
          members
            ? t("members.description", { workspace: members.workspace })
            : t("members.descriptionShort")
        }
        actions={
          manages && (
            <Button onClick={() => setInviting(true)}>
              <Icon name="user-plus" />
              {t("members.invite")}
            </Button>
          )
        }
      />
      {error || !members ? (
        <ScreenError onRetry={onRetry} />
      ) : (
        <Tabs defaultValue="members">
          <TabsList variant="line" indicator="underline">
            <TabsTrigger value="members">{t("members.tabMembers")}</TabsTrigger>
            <TabsTrigger value="invitations">
              {t("members.tabInvitations")}
            </TabsTrigger>
            <TabsTrigger value="roles">{t("members.tabRoles")}</TabsTrigger>
          </TabsList>
          <TabsContent value="members">
            <div className="grid gap-4">
              {!manages && (
                <Alert appearance="outline">
                  <Icon name="info" />
                  <AlertDescription>{t("members.readOnly")}</AlertDescription>
                </Alert>
              )}
              <Notices failure={failure} notice={notice} />
              <PeopleList
                members={members}
                memberMenu={memberMenu}
                invitationMenu={invitationMenu}
              />
            </div>
          </TabsContent>
          <TabsContent value="invitations">
            <div className="grid gap-4">
              <Notices failure={failure} notice={notice} />
              <InvitationList
                rows={members.invitations}
                manages={manages}
                menu={invitationMenu}
                onInvite={() => setInviting(true)}
              />
            </div>
          </TabsContent>
          <TabsContent value="roles">
            <div className="grid gap-4">
              <RoleList />
            </div>
          </TabsContent>
        </Tabs>
      )}
      <InviteDialog
        open={inviting}
        onClose={() => setInviting(false)}
        onInvite={onInvite}
      />
      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("members.removeTitle", { name: removing?.name ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("members.removeDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-agent-confirm={confirmText(
                t("members.removeTitle", { name: removing?.name ?? "" })
              )}
              variant="destructive"
              onClick={async () => {
                if (!removing) return
                setFailure(null)
                const result = await onRemove(removing.id)
                if (!result.ok) setFailure(result.error)
              }}
            >
              {t("members.remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="ghost" size="icon-sm" aria-label={label}>
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Notices({
  failure,
  notice,
}: {
  failure: string | null
  notice: string | null
}) {
  const t = useTranslations("Admin")
  if (failure)
    return (
      <Alert variant="destructive" appearance="soft-tone" live>
        <Icon name="circle-alert" />
        <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
      </Alert>
    )
  if (notice)
    return (
      <Alert variant="success" appearance="soft-tone" live>
        <Icon name="circle-check" />
        <AlertDescription>{notice}</AlertDescription>
      </Alert>
    )
  return null
}

type Column = { id: string; label: string }
type Line = {
  id: string
  title: ReactNode
  cells: Record<string, ReactNode>
  menu?: ReactNode
}

/**
 * Records as a table from 768px, and as one small card each on a phone (the board's H1 phone): the title, then the
 * other columns as label and value.
 */
function Records({
  first,
  columns,
  lines,
  actions,
}: {
  first: string
  columns: Column[]
  lines: Line[]
  actions?: string
}) {
  return (
    <>
      <div className="max-md:hidden">
        <Table density="snug" cellAlign="middle">
          <TableHeader>
            <TableRow>
              <TableHead>{first}</TableHead>
              {columns.map((column) => (
                <TableHead key={column.id}>{column.label}</TableHead>
              ))}
              {actions && (
                <TableHead className="w-12">
                  <span className="sr-only">{actions}</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.id}>
                <TableHead scope="row">{line.title}</TableHead>
                {columns.map((column) => (
                  <TableCell key={column.id}>{line.cells[column.id]}</TableCell>
                ))}
                {actions && <TableCell>{line.menu}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="grid gap-3 md:hidden">
        {lines.map((line) => (
          <Card key={line.id} size="sm">
            <CardHeader>
              <CardTitle>{line.title}</CardTitle>
              {line.menu && <CardAction>{line.menu}</CardAction>}
            </CardHeader>
            <CardContent>
              <Table appearance="inset">
                <TableBody>
                  {columns.map((column) => (
                    <TableRow key={column.id}>
                      <TableHead scope="row" className="w-28">
                        {column.label}
                      </TableHead>
                      <TableCell>{line.cells[column.id]}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}

function RoleName({ role }: { role: Role }) {
  const t = useTranslations("Admin")
  return <>{t(`roles.${role}`)}</>
}

function PeopleList({
  members,
  memberMenu,
  invitationMenu,
}: {
  members: Members
  memberMenu: (row: MemberRow) => ReactNode
  invitationMenu: (row: InvitationRow) => ReactNode
}) {
  const t = useTranslations("Admin")
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })
  const manages =
    members.viewerRole === "owner" || members.viewerRole === "admin"
  const lines: Line[] = [
    ...members.members.map((row) => ({
      id: row.id,
      title: (
        <span className="inline-flex items-center gap-2">
          {row.name}
          {row.you && (
            <Badge variant="info" size="sm">
              {t("members.you")}
            </Badge>
          )}
        </span>
      ),
      cells: {
        role: <RoleName role={row.role} />,
        lastActive: row.lastActiveAt
          ? format.relativeTime(new Date(row.lastActiveAt), now)
          : t("members.never"),
        status: <Badge variant="success">{t("status.active")}</Badge>,
      },
      menu: memberMenu(row),
    })),
    ...members.invitations.map((row) => ({
      id: row.id,
      title: row.email,
      cells: {
        role: <RoleName role={row.role} />,
        lastActive: t("members.notYet"),
        status: row.expired ? (
          <Badge variant="destructive">{t("status.expired")}</Badge>
        ) : (
          <Badge variant="warning">{t("status.invited")}</Badge>
        ),
      },
      menu: invitationMenu(row),
    })),
  ]
  return (
    <Records
      first={t("members.columns.member")}
      columns={[
        { id: "role", label: t("members.columns.role") },
        { id: "lastActive", label: t("members.columns.lastActive") },
        { id: "status", label: t("members.columns.status") },
      ]}
      lines={lines}
      actions={manages ? t("members.columns.actions") : undefined}
    />
  )
}

function InvitationList({
  rows,
  manages,
  menu,
  onInvite,
}: {
  rows: InvitationRow[]
  manages: boolean
  menu: (row: InvitationRow) => ReactNode
  onInvite: () => void
}) {
  const t = useTranslations("Admin")
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })

  if (rows.length === 0)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon name="mail" />
          </EmptyMedia>
          <EmptyTitle>{t("invitations.emptyTitle")}</EmptyTitle>
          <EmptyDescription>
            {manages
              ? t("invitations.emptyDescription")
              : t("invitations.emptyMember")}
          </EmptyDescription>
        </EmptyHeader>
        {manages && (
          <EmptyContent>
            <Button variant="outline" onClick={onInvite}>
              <Icon name="user-plus" />
              {t("members.invite")}
            </Button>
          </EmptyContent>
        )}
      </Empty>
    )

  return (
    <Records
      first={t("invitations.columns.email")}
      columns={[
        { id: "role", label: t("invitations.columns.role") },
        { id: "expires", label: t("invitations.columns.expires") },
        { id: "invitedBy", label: t("invitations.columns.invitedBy") },
      ]}
      lines={rows.map((row) => ({
        id: row.id,
        title: row.email,
        cells: {
          role: <RoleName role={row.role} />,
          expires: row.expired ? (
            <Badge variant="destructive">{t("status.expired")}</Badge>
          ) : (
            format.relativeTime(new Date(row.expiresAt), { now, unit: "day" })
          ),
          invitedBy: row.invitedBy,
        },
        menu: menu(row),
      }))}
      actions={manages ? t("members.columns.actions") : undefined}
    />
  )
}

const ROLES: Role[] = ["owner", "admin", "member"]

function RoleList() {
  const t = useTranslations("Admin")
  return (
    <Records
      first={t("roles.columns.role")}
      columns={[{ id: "can", label: t("roles.columns.can") }]}
      lines={ROLES.map((role) => ({
        id: role,
        title: t(`roles.${role}`),
        cells: { can: t(`roles.can.${role}`) },
      }))}
    />
  )
}

function InviteDialog({
  open,
  onClose,
  onInvite,
}: {
  open: boolean
  onClose: () => void
  onInvite: (input: { email: string; role: string }) => Promise<ActionResult>
}) {
  const t = useTranslations("Admin")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("invite.title")}</DialogTitle>
          <DialogDescription>{t("invite.description")}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so each invitation starts from an empty form. */}
        {open && <InviteForm onClose={onClose} onInvite={onInvite} />}
      </DialogContent>
    </Dialog>
  )
}

/** The errors about the address: shown under the field, the rest in an alert above it. */
const EMAIL_ERRORS = new Set([
  "invalidEmail",
  "alreadyMember",
  "alreadyInvited",
])

function InviteForm({
  onClose,
  onInvite,
}: {
  onClose: () => void
  onInvite: (input: { email: string; role: string }) => Promise<ActionResult>
}) {
  const t = useTranslations("Admin")
  const [email, setEmail] = useState("")
  const [role, setRole] = useState("member")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const fieldError = failure !== null && EMAIL_ERRORS.has(failure)
  const roles = (["member", "admin"] as const).map((value) => ({
    value,
    label: t(`roles.${value}`),
  }))

  function send() {
    setFailure(null)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setFailure("invalidEmail")
    startTransition(async () => {
      const result = await onInvite({ email, role })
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
        if (!pending) send()
      }}
    >
      <FieldGroup>
        {failure && !fieldError && <Notices failure={failure} notice={null} />}
        <Field invalid={fieldError}>
          <FieldLabel>{t("invite.email")}</FieldLabel>
          <Input
            name="email"
            type="email"
            autoComplete="off"
            placeholder="name@example.com"
            value={email}
            autoFocus
            onValueChange={(value) => {
              setEmail(value)
              if (fieldError) setFailure(null)
            }}
          />
          {fieldError && <FieldError>{t(`errors.${failure}`)}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("invite.role")}</FieldLabel>
          <Select
            items={roles}
            value={role}
            onValueChange={(next) => typeof next === "string" && setRole(next)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>{t(`invite.roleHint.${role}`)}</FieldDescription>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          <Icon name="send" />
          {t("invite.send")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The members page while it loads: the head and the tabs as they are, the rows as placeholders. */
export function MembersSkeleton() {
  const t = useTranslations("Admin")
  return (
    <div className="grid gap-6">
      <PageHeader
        title={t("members.title")}
        description={t("members.descriptionShort")}
      />
      <Loading>
        <Records
          first={t("members.columns.member")}
          columns={[
            { id: "role", label: t("members.columns.role") },
            { id: "lastActive", label: t("members.columns.lastActive") },
            { id: "status", label: t("members.columns.status") },
          ]}
          lines={[0, 1, 2].map((i) => ({
            id: String(i),
            title: <Skeleton shape="line" className="h-3.5 w-32" />,
            cells: {
              role: <Skeleton shape="line" className="h-3.5 w-16" />,
              lastActive: <Skeleton shape="line" className="h-3.5 w-20" />,
              status: <Skeleton shape="pill" className="h-6 w-16" />,
            },
          }))}
        />
      </Loading>
    </div>
  )
}
