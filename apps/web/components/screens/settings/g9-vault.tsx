"use client"

import { Fragment, useState, useTransition, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Checkbox } from "@eve-super-agent/ui/components/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Input } from "@eve-super-agent/ui/components/input"
import { Textarea } from "@eve-super-agent/ui/components/textarea"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  FileInput,
  FileInputDropzone,
  FileInputList,
  FileInputTrigger,
} from "@eve-super-agent/ui/components/file-input"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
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

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SkeletonTableRows } from "./skeleton-rows"
import { confirmText } from "@/components/agent/confirm-text"

// G9 · Vault (/settings/vault): the logins, cards, addresses and contacts Eve fills in for the person, and the import
// of saved passwords. It opens only from a private link Eve sends, never in the chat. Follows T28's vault page
// (encrypted logins, cards, addresses, contacts; import of Chrome passwords; the agent sends a link to the right form
// and fills pages without the model seeing the secret). Ours: cards are a wallet (brand, last four digits and expiry;
// the full number is never kept here), a password is never shown on the page, only that one is saved, and the page
// says how long the link stays open; once it closes the vault is locked until a passkey or a new link opens it.

export type VaultTab = "logins" | "cards" | "addresses" | "contacts" | "import"

export type VaultLogin = {
  id: string
  site: string
  username: string
  lastUsed: string
}
export type VaultCard = {
  id: string
  brand: string
  last4: string
  holder: string
  expires: string
  primary?: boolean
}
export type VaultAddress = { id: string; label: string; lines: string }
export type VaultContact = { id: string; name: string; detail: string }

/** What an import did, shown under the file. */
export type VaultImportNotice =
  | { kind: "imported"; added: number; updated: number; skipped: number }
  | { kind: "unreadable" }
  | { kind: "failed" }

export type VaultItems = {
  logins: readonly VaultLogin[]
  cards: readonly VaultCard[]
  addresses: readonly VaultAddress[]
  contacts: readonly VaultContact[]
}

export function VaultView({
  items,
  tab = "logins",
  closesIn,
  locked,
  error,
  onTabChange,
  onAdd,
  onEdit,
  onImport,
  importing,
  importNotice,
  unlocking,
  unlockFailed,
  onUnlock,
  onRetry,
}: {
  items: VaultItems
  tab?: VaultTab
  /** Time the private link stays open, written for people ("14 minutes"). */
  closesIn: string
  /** The link has closed: nothing shows until it is unlocked. */
  locked?: boolean
  error?: ScreenError
  onTabChange?: (tab: VaultTab) => void
  onAdd?: () => void
  onEdit?: (kind: Exclude<VaultTab, "import">, id: string) => void
  onImport?: (files: File[]) => void
  /** A file is being imported. */
  importing?: boolean
  importNotice?: VaultImportNotice
  /** The passkey is being asked for. */
  unlocking?: boolean
  /** The passkey did not open the vault. */
  unlockFailed?: boolean
  onUnlock?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.G9")
  const empty =
    items.logins.length +
      items.cards.length +
      items.addresses.length +
      items.contacts.length ===
    0
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        locked || error ? undefined : (
          <Button onClick={onAdd}>
            <Icon name="plus" />
            {t("add")}
          </Button>
        )
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : locked ? (
        <ScreenEmpty
          icon="lock"
          title={t("lockedTitle")}
          description={t("lockedDescription")}
          action={
            <div className="grid justify-items-center gap-4">
              <Button onClick={onUnlock} pending={unlocking}>
                <Icon name="key" />
                {t("unlock")}
              </Button>
              {unlockFailed && (
                <Alert variant="destructive" appearance="soft-tone" live>
                  <Icon name="circle-alert" />
                  <AlertDescription>{t("unlockFailed")}</AlertDescription>
                </Alert>
              )}
            </div>
          }
        />
      ) : (
        <div className="grid gap-6">
          <Alert variant="primary">
            <Icon name="shield-check" />
            <AlertTitle>{t("privateTitle")}</AlertTitle>
            <AlertDescription>
              {t("privateDescription", { time: closesIn })}
            </AlertDescription>
          </Alert>
          {empty && tab !== "import" ? (
            <ScreenEmpty
              icon="lock"
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={
                <Button
                  variant="outline"
                  onClick={() => onTabChange?.("import")}
                >
                  <Icon name="upload" />
                  {t("importAction")}
                </Button>
              }
            />
          ) : (
            <Tabs
              value={tab}
              onValueChange={(next) => next && onTabChange?.(next as VaultTab)}
            >
              <TabsList aria-label={t("kinds")} phone="fill">
                {(
                  [
                    "logins",
                    "cards",
                    "addresses",
                    "contacts",
                    "import",
                  ] as const
                ).map((kind) => (
                  <TabsTrigger key={kind} value={kind}>
                    {t(`tab.${kind}`)}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="logins">
                <Logins
                  logins={items.logins}
                  onEdit={(id) => onEdit?.("logins", id)}
                />
              </TabsContent>
              <TabsContent value="cards">
                <ListCard
                  title={t("cardsTitle")}
                  description={t("cardsDescription")}
                  icon="credit-card"
                  rows={items.cards.map((card) => ({
                    id: card.id,
                    title: t("cardEnding", {
                      brand: card.brand,
                      last4: card.last4,
                    }),
                    badge: card.primary ? t("primary") : undefined,
                    detail: t("cardDetail", {
                      holder: card.holder,
                      expires: card.expires,
                    }),
                  }))}
                  onEdit={(id) => onEdit?.("cards", id)}
                />
              </TabsContent>
              <TabsContent value="addresses">
                <ListCard
                  title={t("addressesTitle")}
                  description={t("addressesDescription")}
                  icon="map-pin"
                  rows={items.addresses.map((address) => ({
                    id: address.id,
                    title: address.label,
                    detail: address.lines,
                  }))}
                  onEdit={(id) => onEdit?.("addresses", id)}
                />
              </TabsContent>
              <TabsContent value="contacts">
                <ListCard
                  title={t("contactsTitle")}
                  description={t("contactsDescription")}
                  icon="user"
                  rows={items.contacts.map((contact) => ({
                    id: contact.id,
                    title: contact.name,
                    detail: contact.detail,
                  }))}
                  onEdit={(id) => onEdit?.("contacts", id)}
                />
              </TabsContent>
              <TabsContent value="import">
                <Import
                  onImport={onImport}
                  importing={importing}
                  notice={importNotice}
                />
              </TabsContent>
            </Tabs>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

function Logins({
  logins,
  onEdit,
}: {
  logins: readonly VaultLogin[]
  onEdit: (id: string) => void
}) {
  const t = useTranslations("Screens.G9")
  const saved = (
    <Badge variant="secondary">
      <Icon name="lock" />
      {t("passwordSaved")}
    </Badge>
  )
  if (logins.length === 0)
    return (
      <Card size="sm">
        <CardContent>
          <span className="text-muted-foreground">{t("sectionEmpty")}</span>
        </CardContent>
      </Card>
    )
  return (
    <>
      <Card size="sm" className="max-md:hidden">
        <Table aria-label={t("tab.logins")} appearance="card">
          <TableHeader>
            <TableRow>
              <TableHead>{t("site")}</TableHead>
              <TableHead>{t("username")}</TableHead>
              <TableHead>{t("password")}</TableHead>
              <TableHead>{t("lastUsed")}</TableHead>
              <TableHead>
                <span className="sr-only">{t("actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logins.map((login) => (
              <TableRow key={login.id}>
                <TableCell ink>{login.site}</TableCell>
                <TableCell>{login.username}</TableCell>
                <TableCell>{saved}</TableCell>
                <TableCell>{login.lastUsed}</TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("editNamed", { name: login.site })}
                    onClick={() => onEdit(login.id)}
                  >
                    {t("edit")}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card size="sm" className="md:hidden">
        <ItemGroup bleed>
          {logins.map((login, index) => (
            <Fragment key={login.id}>
              {index > 0 && <ItemSeparator />}
              <Item size="row">
                <ItemContent>
                  <ItemTitle>
                    <span className="truncate">{login.site}</span>
                  </ItemTitle>
                  <ItemDescription className="break-all">
                    {login.username}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("editNamed", { name: login.site })}
                    onClick={() => onEdit(login.id)}
                  >
                    {t("edit")}
                  </Button>
                </ItemActions>
              </Item>
            </Fragment>
          ))}
        </ItemGroup>
      </Card>
    </>
  )
}

function ListCard({
  title,
  description,
  icon,
  rows,
  onEdit,
}: {
  title: string
  description: ReactNode
  icon: IconName
  rows: { id: string; title: string; detail: string; badge?: string }[]
  onEdit: (id: string) => void
}) {
  const t = useTranslations("Screens.G9")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 && (
          <span className="text-muted-foreground">{t("sectionEmpty")}</span>
        )}
        <ItemGroup bleed>
          {rows.map((row, index) => (
            <Fragment key={row.id}>
              {index > 0 && <ItemSeparator />}
              <Item size="sm">
                <ItemMedia variant="icon">
                  <Icon name={icon} />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="flex-wrap">
                    {row.title}
                    {row.badge && (
                      <Badge variant="secondary">{row.badge}</Badge>
                    )}
                  </ItemTitle>
                  <ItemDescription>{row.detail}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("editNamed", { name: row.title })}
                    onClick={() => onEdit(row.id)}
                  >
                    {t("edit")}
                  </Button>
                </ItemActions>
              </Item>
            </Fragment>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  )
}

function Import({
  onImport,
  importing,
  notice,
}: {
  onImport?: (files: File[]) => void
  importing?: boolean
  notice?: VaultImportNotice
}) {
  const t = useTranslations("Screens.G9")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("importTitle")}</CardTitle>
        <CardDescription>{t("importDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          <ol className="m-0 grid list-decimal gap-1 ps-5 text-sm text-muted-foreground">
            <li>{t("importStep1")}</li>
            <li>{t("importStep2")}</li>
            <li>{t("importStep3")}</li>
          </ol>
          <FileInput
            accept=".csv,text/csv"
            onValueChange={(files) => onImport?.(Array.from(files ?? []))}
          >
            <FileInputDropzone>
              <div className="grid justify-items-center gap-3 text-center">
                <Icon name="upload" />
                <span className="text-sm text-muted-foreground">
                  {t("dropHint")}
                </span>
                <FileInputTrigger size="sm">{t("chooseFile")}</FileInputTrigger>
              </div>
            </FileInputDropzone>
            <FileInputList aria-label={t("importTitle")} />
          </FileInput>
          {importing ? (
            <Alert variant="primary" inset live>
              <Icon name="upload" />
              <AlertDescription>{t("importing")}</AlertDescription>
            </Alert>
          ) : notice ? (
            <Alert
              variant={notice.kind === "imported" ? "success" : "destructive"}
              inset
              live
            >
              <Icon
                name={
                  notice.kind === "imported" ? "circle-check" : "circle-alert"
                }
              />
              <AlertTitle>{t(`importResult.${notice.kind}`)}</AlertTitle>
              {notice.kind === "imported" && (
                <AlertDescription>
                  {t("importCounts", {
                    added: notice.added,
                    updated: notice.updated,
                    skipped: notice.skipped,
                  })}
                </AlertDescription>
              )}
            </Alert>
          ) : null}
          <span className="text-caption text-muted-foreground">
            {t("importNote")}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

export type VaultItemKind = Exclude<VaultTab, "import">

/** What the dialog saves: the fields of one kind of item, as typed. */
export type VaultItemDraft = Record<string, string | boolean>

export type VaultSaveResult = { ok: true } | { ok: false; error: string }

const FIELDS: Record<
  VaultItemKind,
  { name: string; type?: "password" | "textarea" | "last4" | "expires" }[]
> = {
  logins: [
    { name: "site" },
    { name: "username" },
    { name: "password", type: "password" },
  ],
  cards: [
    { name: "brand" },
    { name: "last4", type: "last4" },
    { name: "holder" },
    { name: "expires", type: "expires" },
  ],
  addresses: [{ name: "label" }, { name: "lines", type: "textarea" }],
  contacts: [{ name: "name" }, { name: "detail" }],
}

/**
 * Add an item of one kind, or change one: its fields, a card's "Pay with this card", and, when changing, Delete, which
 * asks once more in the footer itself. A field the server refuses says why under it; a password left empty when
 * changing a login keeps the saved one.
 */
export function VaultItemDialog({
  open,
  kind,
  item,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean
  kind: VaultItemKind
  /** Changing this item (its id and current fields); undefined: adding one. */
  item?: { id: string; values: VaultItemDraft }
  onClose: () => void
  onSave: (draft: VaultItemDraft) => Promise<VaultSaveResult>
  onDelete?: (id: string) => Promise<VaultSaveResult>
}) {
  const t = useTranslations("Screens.G9")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t(item ? `dialog.${kind}.edit` : `dialog.${kind}.add`)}
          </DialogTitle>
          <DialogDescription>
            {t(`dialog.${kind}.description`)}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ItemForm
            key={`${kind}:${item?.id ?? "new"}`}
            kind={kind}
            item={item}
            onClose={onClose}
            onSave={onSave}
            onDelete={onDelete}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ItemForm({
  kind,
  item,
  onClose,
  onSave,
  onDelete,
}: {
  kind: VaultItemKind
  item?: { id: string; values: VaultItemDraft }
  onClose: () => void
  onSave: (draft: VaultItemDraft) => Promise<VaultSaveResult>
  onDelete?: (id: string) => Promise<VaultSaveResult>
}) {
  const t = useTranslations("Screens.G9")
  const [draft, setDraft] = useState<VaultItemDraft>(() => ({
    ...Object.fromEntries(FIELDS[kind].map((field) => [field.name, ""])),
    ...(kind === "cards" ? { primary: false } : {}),
    ...item?.values,
    password: "",
  }))
  const [failure, setFailure] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()
  const fieldNames = FIELDS[kind].map((field) => field.name)
  const fieldError = failure && fieldNames.includes(failure) ? failure : null
  const run = (action: () => Promise<VaultSaveResult>) =>
    startTransition(async () => {
      const result = await action().catch((): VaultSaveResult => ({
        ok: false,
        error: "generic",
      }))
      if (!result.ok) return setFailure(result.error)
      onClose()
    })
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        const missing = FIELDS[kind].find(
          (field) =>
            !String(draft[field.name] ?? "").trim() &&
            !(field.type === "password" && item)
        )
        if (missing) return setFailure(missing.name)
        setFailure(null)
        run(() => onSave(draft))
      }}
    >
      <FieldGroup>
        {failure && !fieldError && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>{t("errors.generic")}</AlertDescription>
          </Alert>
        )}
        {FIELDS[kind].map((field) => {
          const id = `vault-${kind}-${field.name}`
          const invalid = fieldError === field.name
          const value = String(draft[field.name] ?? "")
          const change = (next: string) => {
            setDraft((current) => ({ ...current, [field.name]: next }))
            if (invalid) setFailure(null)
          }
          const hint =
            field.type === "password" && item
              ? t("fields.passwordKeep")
              : t.has(`fields.${field.name}Hint`)
                ? t(`fields.${field.name}Hint`)
                : null
          return (
            <Field key={field.name} invalid={invalid}>
              <FieldLabel htmlFor={id}>
                {t(`fields.${kind}.${field.name}`)}
              </FieldLabel>
              {field.type === "textarea" ? (
                <Textarea
                  id={id}
                  value={value}
                  rows={3}
                  onValueChange={change}
                />
              ) : (
                <Input
                  id={id}
                  value={value}
                  type={field.type === "password" ? "password" : "text"}
                  autoComplete={
                    field.type === "password" ? "new-password" : "off"
                  }
                  spellCheck={false}
                  inputMode={field.type === "last4" ? "numeric" : undefined}
                  maxLength={
                    field.type === "last4"
                      ? 4
                      : field.type === "expires"
                        ? 5
                        : undefined
                  }
                  placeholder={field.type === "expires" ? "MM/YY" : undefined}
                  onValueChange={change}
                />
              )}
              {invalid ? (
                <FieldError>{t(`errors.${field.name}`)}</FieldError>
              ) : (
                hint && <FieldDescription>{hint}</FieldDescription>
              )}
            </Field>
          )
        })}
        {kind === "cards" && (
          <Field orientation="horizontal">
            <Checkbox
              id="vault-cards-primary"
              checked={draft.primary === true}
              onCheckedChange={(checked) =>
                setDraft((current) => ({
                  ...current,
                  primary: checked === true,
                }))
              }
            />
            <FieldContent>
              <FieldLabel htmlFor="vault-cards-primary">
                {t("fields.cards.primary")}
              </FieldLabel>
              <FieldDescription>
                {t("fields.cards.primaryHint")}
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
      </FieldGroup>
      {confirming && item && onDelete ? (
        <DialogFooter>
          <span className="me-auto self-center text-sm text-muted-foreground">
            {t("deleteConfirm")}
          </span>
          <Button
            variant="cancel"
            type="button"
            onClick={() => setConfirming(false)}
          >
            {t("cancel")}
          </Button>
          <Button
            variant="destructive"
            type="button"
            pending={pending}
            data-agent-confirm={confirmText(t("deleteConfirm"))}
            onClick={() => run(() => onDelete(item.id))}
          >
            {t("delete")}
          </Button>
        </DialogFooter>
      ) : (
        <DialogFooter>
          {item && onDelete && (
            <Button
              variant="ghost"
              type="button"
              className="me-auto"
              onClick={() => setConfirming(true)}
            >
              <Icon name="trash" />
              {t("delete")}
            </Button>
          )}
          <Button variant="cancel" type="button" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" pending={pending}>
            {t("save")}
          </Button>
        </DialogFooter>
      )}
    </form>
  )
}

/** The shape of the loaded page: the private-link note, the five tabs, then the logins' rows. */
export function VaultSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <Skeleton shape="block" className="h-23 w-full" />
        <div className="grid gap-6">
          <Skeleton shape="pill" className="h-11.5 w-full max-w-116" />
          <Card size="sm">
            <SkeletonTableRows rows={6} />
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
