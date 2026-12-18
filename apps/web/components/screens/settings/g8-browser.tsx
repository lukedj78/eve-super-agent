"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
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
import { Icon } from "@eve-super-agent/ui/components/icon"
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
import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import {
  SkeletonCardHead,
  SkeletonRows,
  SkeletonTableRows,
} from "./skeleton-rows"

// G8 · Browser (/settings/browser): what Eve's browser keeps between tasks: the identities it is signed in with on
// each site, where its logins come from, the wallet it pays with, and the rules it follows. Follows T22's agent tools
// (saved identities in context_*, logins in vault_* and onepassword_*, disconnect asks first) and T28's wallet page
// (set up, connect, sign in again, disconnect). Ours: T22 has no page for these, so they are one page here; the
// wallet shows the card's last four digits only (we keep a wallet, never the full number), and a failed sign-in
// names the site and sends the person to the vault to fix it.

export type BrowserIdentity = {
  id: string
  name: string
  site: string
  login: string
  source: "vault" | "manager"
  lastUsed: string
  status: "signed-in" | "signed-out" | "failed"
}

export type BrowserWallet = {
  brand: string
  last4: string
  expires: string
  limit: string
}

export type BrowserRules = {
  askSignIn: boolean
  limit: string
  keep: "1" | "7" | "30"
}

export function BrowserView({
  identities,
  wallet,
  manager,
  rules,
  failure,
  error,
  onAdd,
  onSignOut,
  onOpenVault,
  onWallet,
  onManager,
  onRulesChange,
  onRetry,
}: {
  identities: readonly BrowserIdentity[]
  /** The wallet Eve pays with; undefined when none is set up. */
  wallet?: BrowserWallet
  /** The password manager's vault, when one is connected. */
  manager?: string
  rules: BrowserRules
  /** The id of the identity whose last sign-in failed. */
  failure?: string
  error?: ScreenError
  onAdd?: () => void
  onSignOut?: (id: string) => void
  onOpenVault?: () => void
  onWallet?: (action: "set-up" | "sign-in-again" | "disconnect") => void
  onManager?: (action: "connect" | "disconnect") => void
  onRulesChange?: (rules: BrowserRules) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.G8")
  const failed = identities.find((identity) => identity.id === failure)
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button onClick={onAdd}>
          <Icon name="plus" />
          {t("add")}
        </Button>
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid gap-6">
          {failed && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>{t("failedTitle", { site: failed.site })}</AlertTitle>
              <AlertDescription>
                {t("failedDescription", { name: failed.name })}
              </AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onOpenVault}>
                  <Icon name="lock" />
                  {t("openVault")}
                </Button>
              </AlertAction>
            </Alert>
          )}
          <section aria-labelledby="g8-identities" className="grid gap-3">
            <h2 id="g8-identities" className="m-0 eyebrow">
              {t("identities")}
            </h2>
            {identities.length === 0 ? (
              <ScreenEmpty
                icon="globe"
                title={t("emptyTitle")}
                description={t("emptyDescription")}
                action={
                  <Button variant="outline" onClick={onAdd}>
                    <Icon name="plus" />
                    {t("add")}
                  </Button>
                }
              />
            ) : (
              <>
                <Card size="sm" className="max-md:hidden">
                  <Table aria-label={t("identities")} appearance="card">
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("identity")}</TableHead>
                        <TableHead>{t("login")}</TableHead>
                        <TableHead>{t("from")}</TableHead>
                        <TableHead>{t("lastUsed")}</TableHead>
                        <TableHead>{t("status")}</TableHead>
                        <TableHead>
                          <span className="sr-only">{t("actions")}</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {identities.map((identity) => (
                        <TableRow key={identity.id}>
                          <TableCell ink>
                            <span className="grid min-w-0">
                              <span className="truncate">{identity.name}</span>
                              <span className="truncate text-caption text-muted-foreground">
                                {identity.site}
                              </span>
                            </span>
                          </TableCell>
                          <TableCell>{identity.login}</TableCell>
                          <TableCell>
                            {t(`source.${identity.source}`)}
                          </TableCell>
                          <TableCell>{identity.lastUsed}</TableCell>
                          <TableCell>
                            <Status status={identity.status} />
                          </TableCell>
                          <TableCell>
                            {identity.status === "signed-in" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={t("signOutNamed", {
                                  name: identity.name,
                                })}
                                onClick={() => onSignOut?.(identity.id)}
                              >
                                {t("signOut")}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
                <Card size="sm" className="md:hidden">
                  <ItemGroup bleed>
                    {identities.map((identity, index) => (
                      <Fragment key={identity.id}>
                        {index > 0 && <ItemSeparator />}
                        <Item size="row">
                          <ItemContent>
                            <ItemTitle>
                              <span className="truncate">{identity.name}</span>
                            </ItemTitle>
                            <ItemDescription>
                              {identity.site} · {identity.lastUsed}
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <Status status={identity.status} />
                          </ItemActions>
                        </Item>
                      </Fragment>
                    ))}
                  </ItemGroup>
                </Card>
              </>
            )}
          </section>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="grid gap-6">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>{t("walletTitle")}</CardTitle>
                  <CardDescription>{t("walletDescription")}</CardDescription>
                  <CardAction>
                    {wallet ? (
                      <Badge variant="success">{t("connected")}</Badge>
                    ) : (
                      <Badge variant="secondary">{t("notSetUp")}</Badge>
                    )}
                  </CardAction>
                </CardHeader>
                <CardContent>
                  {wallet ? (
                    <div className="flex items-center gap-3">
                      <Avatar shape="square" tone="muted" aria-hidden="true">
                        <AvatarFallback>
                          <Icon name="credit-card" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="grid min-w-0 flex-1">
                        <span className="truncate">
                          {t("cardEnding", {
                            brand: wallet.brand,
                            last4: wallet.last4,
                          })}
                        </span>
                        <span className="truncate text-caption text-muted-foreground">
                          {t("cardFacts", {
                            expires: wallet.expires,
                            limit: wallet.limit,
                          })}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">
                      {t("walletNone")}
                    </span>
                  )}
                </CardContent>
                <CardFooter>
                  {wallet ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onWallet?.("sign-in-again")}
                      >
                        {t("signInAgain")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onWallet?.("disconnect")}
                      >
                        {t("disconnect")}
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onWallet?.("set-up")}
                    >
                      <Icon name="wallet" />
                      {t("setUpWallet")}
                    </Button>
                  )}
                </CardFooter>
              </Card>
              <Card size="sm">
                <CardHeader>
                  <CardTitle>{t("loginsTitle")}</CardTitle>
                  <CardDescription>{t("loginsDescription")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ItemGroup bleed>
                    <Item size="row">
                      <ItemMedia variant="icon">
                        <Icon name="lock" />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>{t("vault")}</ItemTitle>
                        <ItemDescription>{t("vaultHint")}</ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={onOpenVault}
                        >
                          {t("openVault")}
                        </Button>
                      </ItemActions>
                    </Item>
                    <ItemSeparator />
                    <Item size="row">
                      <ItemMedia variant="icon">
                        <Icon name="key" />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>
                          {t("manager")}
                          {manager && (
                            <Badge variant="success">{t("connected")}</Badge>
                          )}
                        </ItemTitle>
                        <ItemDescription>
                          {manager
                            ? t("managerHint", { vault: manager })
                            : t("managerNone")}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        {manager ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onManager?.("disconnect")}
                          >
                            {t("disconnect")}
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onManager?.("connect")}
                          >
                            {t("connect")}
                          </Button>
                        )}
                      </ItemActions>
                    </Item>
                  </ItemGroup>
                </CardContent>
              </Card>
            </div>
            <SettingsList
              title={t("rulesTitle")}
              description={t("rulesDescription")}
              density="compact"
              rows={[
                {
                  id: "ask",
                  label: t("askSignIn"),
                  description: t("askSignInHint"),
                  control: {
                    type: "switch",
                    checked: rules.askSignIn,
                    onChange: (askSignIn) =>
                      onRulesChange?.({ ...rules, askSignIn }),
                  },
                },
                {
                  id: "purchase",
                  label: t("askPurchase"),
                  description: t("askPurchaseHint"),
                  control: { type: "fixed", label: t("always"), icon: "lock" },
                },
                {
                  id: "limit",
                  label: t("limit"),
                  description: t("limitHint"),
                  control: {
                    type: "input",
                    value: rules.limit,
                    unit: "€",
                    inputMode: "decimal",
                    onChange: (limit) => onRulesChange?.({ ...rules, limit }),
                  },
                },
                {
                  id: "keep",
                  label: t("keep"),
                  description: t("keepHint"),
                  control: {
                    type: "select",
                    value: rules.keep,
                    options: (["1", "7", "30"] as const).map((days) => ({
                      value: days,
                      label: t("days", { count: Number(days) }),
                    })),
                    onChange: (keep) =>
                      onRulesChange?.({
                        ...rules,
                        keep: keep as BrowserRules["keep"],
                      }),
                  },
                },
              ]}
            />
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

function Status({ status }: { status: BrowserIdentity["status"] }) {
  const t = useTranslations("Screens.G8")
  const variant =
    status === "signed-in"
      ? "success"
      : status === "failed"
        ? "destructive"
        : "secondary"
  return <Badge variant={variant}>{t(`state.${status}`)}</Badge>
}

/** The shape of the loaded page: the identities' table (six rows), then the wallet and logins beside the rules. */
export function BrowserSkeleton() {
  const card = (rows: number, key: string) => (
    <Card key={key} size="sm">
      <SkeletonCardHead />
      <SkeletonRows rows={rows} />
    </Card>
  )
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <div className="grid gap-3">
          <Skeleton shape="line" className="h-3 w-24" />
          <Card size="sm">
            <SkeletonTableRows rows={6} />
          </Card>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="grid gap-6">
            {card(1, "wallet")}
            {card(2, "logins")}
          </div>
          {card(4, "rules")}
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
