import { createHash, randomBytes, randomUUID } from "node:crypto"

import { and, asc, desc, eq, gt, isNull, ne, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import {
  browserIdentity,
  browserSettings,
  loginRequest,
  vaultItem,
  vaultLink,
} from "./schema/vault.ts"
import { openSecret, sealSecret } from "./secrets.ts"

// The vault (G9), the browser's identities and rules (G8) and the sign-ins the person approves (G7), per person and
// workspace. Every query is keyed on the workspace and the person the session verified; a link's token is looked up
// by its SHA-256 and then checked against that person. Passwords and the password manager's token are sealed with the
// workspace, the person and the item as associated data; nothing here lists them. Nothing here signs in anywhere: the
// agent's browser does that, in a separate step.

const VAULT_PURPOSE = "vault-login"
const MANAGER_PURPOSE = "password-manager"
const loginScope = (org: string, user: string, id: string) =>
  `${org}:${user}:vault:${id}`
const managerScope = (org: string, user: string) =>
  `${org}:${user}:password-manager`

export const VAULT_LINK_MINUTES = 15
export const LOGIN_REQUEST_MINUTES = 10
export const VAULT_FIELD_MAX = 200

export class VaultInputError extends Error {
  readonly field: string
  constructor(field: string) {
    super(`Vault: invalid ${field}`)
    this.field = field
  }
}

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex")
const newToken = () => randomBytes(32).toString("base64url")

const clean = (value: unknown, field: string, required = true) => {
  const text = String(value ?? "").trim()
  if ((required && !text) || text.length > VAULT_FIELD_MAX)
    throw new VaultInputError(field)
  return text
}

/** A site as people write it: the host, without the scheme, `www.` or a path. */
export function siteOf(value: string): string {
  const text = value.trim().toLowerCase()
  if (!text) return ""
  try {
    const url = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//.test(text) ? text : `https://${text}`
    )
    return url.hostname.replace(/^www\./, "")
  } catch {
    return text
  }
}

const mine = <T extends { organizationId: unknown; userId: unknown }>(
  table: T,
  organizationId: string,
  userId: string
) =>
  and(
    eq(table.organizationId as never, organizationId),
    eq(table.userId as never, userId)
  )

// --- Vault items ---------------------------------------------------------------------------------------------------

export type VaultLoginRecord = {
  id: string
  site: string
  username: string
  lastUsedAt: Date | null
}
export type VaultCardRecord = {
  id: string
  brand: string
  last4: string
  holder: string
  expires: string
  primary: boolean
}
export type VaultAddressRecord = { id: string; label: string; lines: string }
export type VaultContactRecord = { id: string; name: string; detail: string }
export type VaultRecord = {
  logins: VaultLoginRecord[]
  cards: VaultCardRecord[]
  addresses: VaultAddressRecord[]
  contacts: VaultContactRecord[]
}

/** The person's vault, without a single password. */
export async function listVault(
  db: Db,
  organizationId: string,
  userId: string
): Promise<VaultRecord> {
  const rows = await db
    .select({
      id: vaultItem.id,
      kind: vaultItem.kind,
      title: vaultItem.title,
      detail: vaultItem.detail,
      holder: vaultItem.holder,
      expires: vaultItem.expires,
      primary: vaultItem.primary,
      lastUsedAt: vaultItem.lastUsedAt,
    })
    .from(vaultItem)
    .where(mine(vaultItem, organizationId, userId))
    .orderBy(
      sql`${vaultItem.lastUsedAt} desc nulls last`,
      asc(vaultItem.createdAt)
    )
  const vault: VaultRecord = {
    logins: [],
    cards: [],
    addresses: [],
    contacts: [],
  }
  for (const row of rows)
    if (row.kind === "login")
      vault.logins.push({
        id: row.id,
        site: row.title,
        username: row.detail,
        lastUsedAt: row.lastUsedAt,
      })
    else if (row.kind === "card")
      vault.cards.push({
        id: row.id,
        brand: row.title,
        last4: row.detail,
        holder: row.holder,
        expires: row.expires,
        primary: row.primary,
      })
    else if (row.kind === "address")
      vault.addresses.push({ id: row.id, label: row.title, lines: row.detail })
    else
      vault.contacts.push({ id: row.id, name: row.title, detail: row.detail })
  return vault
}

export type VaultInput =
  | { kind: "login"; site: string; username: string; password?: string }
  | {
      kind: "card"
      brand: string
      last4: string
      holder: string
      expires: string
      primary?: boolean
    }
  | { kind: "address"; label: string; lines: string }
  | { kind: "contact"; name: string; detail: string }

/**
 * Adds an item, or changes one of the person's own (`id`). A login's password is sealed; left empty on a change, the
 * saved one stays. A card keeps only its last four digits: anything longer is refused, so a full number is never stored.
 */
export async function saveVaultItem(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  input: VaultInput,
  id?: string
): Promise<string> {
  const itemId = id ?? randomUUID()
  let values: {
    title: string
    detail: string
    holder?: string
    expires?: string
    primary?: boolean
    sealed?: ReturnType<typeof sealSecret>
  }
  if (input.kind === "login") {
    const site = siteOf(clean(input.site, "site"))
    values = { title: site, detail: clean(input.username, "username") }
    const password = String(input.password ?? "")
    if (password.length > 1000) throw new VaultInputError("password")
    if (password)
      values.sealed = sealSecret(
        serverSecret,
        VAULT_PURPOSE,
        loginScope(organizationId, userId, itemId),
        password
      )
    else if (!id) throw new VaultInputError("password")
  } else if (input.kind === "card") {
    const last4 = String(input.last4 ?? "").trim()
    if (!/^\d{4}$/.test(last4)) throw new VaultInputError("last4")
    const expires = String(input.expires ?? "").trim()
    const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expires)
    if (!match) throw new VaultInputError("expires")
    values = {
      title: clean(input.brand, "brand"),
      detail: last4,
      holder: clean(input.holder, "holder"),
      expires,
      primary: input.primary === true,
    }
  } else if (input.kind === "address")
    values = {
      title: clean(input.label, "label"),
      detail: clean(input.lines, "lines"),
    }
  else
    values = {
      title: clean(input.name, "name"),
      detail: clean(input.detail, "detail"),
    }
  await db.transaction(async (tx) => {
    if (values.primary)
      await tx
        .update(vaultItem)
        .set({ primary: false })
        .where(
          and(
            mine(vaultItem, organizationId, userId),
            eq(vaultItem.kind, "card")
          )
        )
    if (id) {
      const updated = await tx
        .update(vaultItem)
        .set(values)
        .where(
          and(
            mine(vaultItem, organizationId, userId),
            eq(vaultItem.id, id),
            eq(vaultItem.kind, input.kind)
          )
        )
        .returning({ id: vaultItem.id })
      if (updated.length === 0) throw new VaultInputError("id")
    } else
      await tx.insert(vaultItem).values({
        id: itemId,
        organizationId,
        userId,
        kind: input.kind,
        ...values,
      })
  })
  return itemId
}

/** Deletes one of the person's own items; false when there is none with that id. */
export async function deleteVaultItem(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .delete(vaultItem)
    .where(and(mine(vaultItem, organizationId, userId), eq(vaultItem.id, id)))
    .returning({ id: vaultItem.id })
  return rows.length > 0
}

/** The card Eve pays with (the wallet, G8): one of the person's cards, or none. */
export async function setWalletCard(
  db: Db,
  organizationId: string,
  userId: string,
  id: string | null
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(vaultItem)
      .set({ primary: false })
      .where(
        and(mine(vaultItem, organizationId, userId), eq(vaultItem.kind, "card"))
      )
    if (id)
      await tx
        .update(vaultItem)
        .set({ primary: true })
        .where(
          and(
            mine(vaultItem, organizationId, userId),
            eq(vaultItem.kind, "card"),
            eq(vaultItem.id, id)
          )
        )
  })
}

/** A login's password, for the agent's browser to fill in; null when the person has no such login. */
export async function readVaultPassword(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  id: string
): Promise<string | null> {
  const [row] = await db
    .select({ sealed: vaultItem.sealed })
    .from(vaultItem)
    .where(
      and(
        mine(vaultItem, organizationId, userId),
        eq(vaultItem.id, id),
        eq(vaultItem.kind, "login")
      )
    )
    .limit(1)
  if (!row?.sealed) return null
  return openSecret(
    serverSecret,
    VAULT_PURPOSE,
    loginScope(organizationId, userId, id),
    row.sealed
  )
}

export type ImportedLogin = { site: string; username: string; password: string }

/**
 * Reads a passwords CSV exported by a browser or a password manager (Chrome, Edge, Safari, Firefox, 1Password,
 * Bitwarden): a header row naming the url (or website, login_uri), username (or login_username) and password columns.
 * Rows without a site, a username or a password are skipped and counted.
 */
export function parseLoginsCsv(text: string): {
  logins: ImportedLogin[]
  skipped: number
} {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      row.push(field)
      field = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else field += char
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  const [header, ...body] = rows.filter((r) => r.some((cell) => cell.trim()))
  if (!header) return { logins: [], skipped: 0 }
  const names = header.map((name) => name.trim().toLowerCase())
  const column = (...options: string[]) =>
    names.findIndex((name) => options.includes(name))
  const url = column("url", "website", "login_uri", "uri", "site")
  const username = column("username", "login_username", "login", "email")
  const password = column("password", "login_password")
  if (url < 0 || username < 0 || password < 0)
    return { logins: [], skipped: body.length }
  const logins: ImportedLogin[] = []
  let skipped = 0
  for (const cells of body) {
    const item = {
      site: siteOf(cells[url] ?? ""),
      username: (cells[username] ?? "").trim(),
      password: cells[password] ?? "",
    }
    if (
      item.site &&
      item.username &&
      item.password &&
      item.site.length <= VAULT_FIELD_MAX &&
      item.username.length <= VAULT_FIELD_MAX &&
      item.password.length <= 1000
    )
      logins.push(item)
    else skipped++
  }
  return { logins, skipped }
}

/** Saves imported logins: a site and username already in the vault gets the new password, the rest are added. */
export async function importVaultLogins(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  logins: readonly ImportedLogin[]
): Promise<{ added: number; updated: number }> {
  const existing = await db
    .select({ id: vaultItem.id, site: vaultItem.title, user: vaultItem.detail })
    .from(vaultItem)
    .where(
      and(mine(vaultItem, organizationId, userId), eq(vaultItem.kind, "login"))
    )
  const byKey = new Map(
    existing.map((row) => [`${row.site}\n${row.user}`, row.id])
  )
  let added = 0
  let updated = 0
  for (const login of logins) {
    const id = byKey.get(`${siteOf(login.site)}\n${login.username.trim()}`)
    const saved = await saveVaultItem(
      db,
      serverSecret,
      organizationId,
      userId,
      { kind: "login", ...login },
      id
    )
    byKey.set(`${siteOf(login.site)}\n${login.username.trim()}`, saved)
    if (id) updated++
    else added++
  }
  return { added, updated }
}

// --- Private links to the vault ------------------------------------------------------------------------------------

/** A private link to the vault for the person, open for 15 minutes. Returns the token for the link; only its hash is kept. */
export async function createVaultLink(
  db: Db,
  organizationId: string,
  userId: string,
  now: Date = new Date()
): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken()
  const expiresAt = new Date(now.getTime() + VAULT_LINK_MINUTES * 60_000)
  await db.insert(vaultLink).values({
    tokenHash: hashToken(token),
    organizationId,
    userId,
    expiresAt,
    createdAt: now,
  })
  return { token, expiresAt }
}

/** When a link stops opening the vault for this person; null when it is not theirs, unknown or closed. */
export async function vaultLinkOpenUntil(
  db: Db,
  token: string,
  organizationId: string,
  userId: string,
  now: Date = new Date()
): Promise<Date | null> {
  if (!token) return null
  const [row] = await db
    .select({ expiresAt: vaultLink.expiresAt })
    .from(vaultLink)
    .where(
      and(
        eq(vaultLink.tokenHash, hashToken(token)),
        mine(vaultLink, organizationId, userId)
      )
    )
    .limit(1)
  return row && row.expiresAt > now ? row.expiresAt : null
}

// --- Sign-ins the person approves (G7) -----------------------------------------------------------------------------

export type LoginRequestInput = {
  site: string
  account: string
  source: "vault" | "manager"
  vault?: string
  reason: string
  chatId?: string
  chat?: string
}

/** Eve asks to sign in: a request the person approves from a link that works for ten minutes. */
export async function createLoginRequest(
  db: Db,
  organizationId: string,
  userId: string,
  input: LoginRequestInput,
  now: Date = new Date()
): Promise<{ id: string; token: string; expiresAt: Date }> {
  const token = newToken()
  const id = randomUUID()
  const expiresAt = new Date(now.getTime() + LOGIN_REQUEST_MINUTES * 60_000)
  await db.insert(loginRequest).values({
    id,
    tokenHash: hashToken(token),
    organizationId,
    userId,
    site: siteOf(clean(input.site, "site")),
    account: clean(input.account, "account"),
    source: input.source === "manager" ? "manager" : "vault",
    vault: clean(input.vault ?? "", "vault", false),
    reason: String(input.reason ?? "")
      .trim()
      .slice(0, 1000),
    chatId: input.chatId ?? null,
    chat: clean(input.chat ?? "", "chat", false),
    createdAt: now,
    expiresAt,
  })
  return { id, token, expiresAt }
}

export type LoginRequestRecord = {
  id: string
  organizationId: string
  site: string
  account: string
  source: "vault" | "manager"
  vault: string
  reason: string
  chatId: string | null
  chat: string
  createdAt: Date
  expiresAt: Date
  /** waiting, approved or denied; a waiting request past its time is expired. */
  state: "waiting" | "approved" | "denied" | "expired"
}

/**
 * The request behind a link, for its own person only (in whichever workspace it was made: the caller checks they are
 * still a member); null when the link is unknown or someone else's.
 */
export async function readLoginRequest(
  db: Db,
  token: string,
  userId: string,
  now: Date = new Date()
): Promise<LoginRequestRecord | null> {
  const [row] = await db
    .select()
    .from(loginRequest)
    .where(
      and(
        eq(loginRequest.tokenHash, hashToken(token)),
        eq(loginRequest.userId, userId)
      )
    )
    .limit(1)
  if (!row) return null
  return {
    id: row.id,
    organizationId: row.organizationId,
    site: row.site,
    account: row.account,
    source: row.source,
    vault: row.vault,
    reason: row.reason,
    chatId: row.chatId,
    chat: row.chat,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    state:
      row.status === "waiting" && row.expiresAt <= now ? "expired" : row.status,
  }
}

/** The person's answer. Only a waiting request still in its time changes; returns what the request is now. */
export async function decideLoginRequest(
  db: Db,
  token: string,
  userId: string,
  answer: "approved" | "denied",
  now: Date = new Date()
): Promise<LoginRequestRecord | null> {
  const current = await readLoginRequest(db, token, userId, now)
  if (!current || current.state !== "waiting") return current
  await db
    .update(loginRequest)
    .set({ status: answer, decidedAt: now })
    .where(
      and(eq(loginRequest.id, current.id), eq(loginRequest.status, "waiting"))
    )
  return readLoginRequest(db, token, userId, now)
}

// --- The browser's identities and rules (G8) -----------------------------------------------------------------------

export type BrowserIdentityRecord = {
  id: string
  name: string
  site: string
  login: string
  source: "vault" | "manager"
  status: "signed-in" | "signed-out" | "failed"
  lastUsedAt: Date | null
}

export async function listBrowserIdentities(
  db: Db,
  organizationId: string,
  userId: string
): Promise<BrowserIdentityRecord[]> {
  return db
    .select({
      id: browserIdentity.id,
      name: browserIdentity.name,
      site: browserIdentity.site,
      login: browserIdentity.login,
      source: browserIdentity.source,
      status: browserIdentity.status,
      lastUsedAt: browserIdentity.lastUsedAt,
    })
    .from(browserIdentity)
    .where(mine(browserIdentity, organizationId, userId))
    .orderBy(
      sql`${browserIdentity.lastUsedAt} desc nulls last`,
      desc(browserIdentity.createdAt)
    )
}

/** An identity the person adds ahead, signed out until Eve first signs in with it. */
export async function addBrowserIdentity(
  db: Db,
  organizationId: string,
  userId: string,
  input: {
    name: string
    site: string
    login: string
    source: "vault" | "manager"
  }
): Promise<string> {
  const id = randomUUID()
  await db.insert(browserIdentity).values({
    id,
    organizationId,
    userId,
    name: clean(input.name, "name"),
    site: siteOf(clean(input.site, "site")),
    login: clean(input.login, "login"),
    source: input.source === "manager" ? "manager" : "vault",
  })
  return id
}

/** Signs an identity out: Eve's browser forgets the session and asks again next time. */
export async function signOutBrowserIdentity(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .update(browserIdentity)
    .set({ status: "signed-out" })
    .where(
      and(
        mine(browserIdentity, organizationId, userId),
        eq(browserIdentity.id, id),
        ne(browserIdentity.status, "signed-out")
      )
    )
    .returning({ id: browserIdentity.id })
  return rows.length > 0
}

export type BrowserRulesRecord = {
  askSignIn: boolean
  purchaseLimit: number
  keepDays: 1 | 7 | 30
}

export type BrowserSettingsRecord = BrowserRulesRecord & {
  /** The password manager's vault, when one is connected. */
  manager: string | null
}

export const DEFAULT_BROWSER_RULES: BrowserRulesRecord = {
  askSignIn: true,
  purchaseLimit: 100,
  keepDays: 7,
}

const keepOf = (days: number): 1 | 7 | 30 =>
  days === 1 || days === 30 ? days : 7

export async function getBrowserSettings(
  db: Db,
  organizationId: string,
  userId: string
): Promise<BrowserSettingsRecord> {
  const [row] = await db
    .select({
      askSignIn: browserSettings.askSignIn,
      purchaseLimit: browserSettings.purchaseLimit,
      keepDays: browserSettings.keepDays,
      manager: browserSettings.managerVault,
    })
    .from(browserSettings)
    .where(mine(browserSettings, organizationId, userId))
    .limit(1)
  return row
    ? { ...row, keepDays: keepOf(row.keepDays) }
    : { ...DEFAULT_BROWSER_RULES, manager: null }
}

export async function saveBrowserRules(
  db: Db,
  organizationId: string,
  userId: string,
  rules: BrowserRulesRecord
): Promise<void> {
  const limit = Math.round(Number(rules.purchaseLimit))
  if (!Number.isFinite(limit) || limit < 0 || limit > 1_000_000)
    throw new VaultInputError("limit")
  const values = {
    askSignIn: rules.askSignIn === true,
    purchaseLimit: limit,
    keepDays: keepOf(Number(rules.keepDays)),
  }
  await db
    .insert(browserSettings)
    .values({ organizationId, userId, ...values })
    .onConflictDoUpdate({
      target: [browserSettings.organizationId, browserSettings.userId],
      set: values,
    })
}

/** Connects a password manager: its vault's name and an access token, sealed for the person. */
export async function connectPasswordManager(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  input: { vault: string; token: string }
): Promise<void> {
  const vault = clean(input.vault, "vault")
  const token = String(input.token ?? "").trim()
  if (token.length < 20 || token.length > 4000)
    throw new VaultInputError("token")
  const values = {
    managerVault: vault,
    managerSealed: sealSecret(
      serverSecret,
      MANAGER_PURPOSE,
      managerScope(organizationId, userId),
      token
    ),
    managerConnectedAt: new Date(),
  }
  await db
    .insert(browserSettings)
    .values({ organizationId, userId, ...values })
    .onConflictDoUpdate({
      target: [browserSettings.organizationId, browserSettings.userId],
      set: values,
    })
}

export async function disconnectPasswordManager(
  db: Db,
  organizationId: string,
  userId: string
): Promise<void> {
  await db
    .update(browserSettings)
    .set({ managerVault: null, managerSealed: null, managerConnectedAt: null })
    .where(mine(browserSettings, organizationId, userId))
}

/** The password manager's token, for the agent's browser; null when none is connected. */
export async function readPasswordManagerToken(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string
): Promise<string | null> {
  const [row] = await db
    .select({ sealed: browserSettings.managerSealed })
    .from(browserSettings)
    .where(mine(browserSettings, organizationId, userId))
    .limit(1)
  if (!row?.sealed) return null
  return openSecret(
    serverSecret,
    MANAGER_PURPOSE,
    managerScope(organizationId, userId),
    row.sealed
  )
}

/** How many identities Eve's browser keeps in the whole workspace (H6 says what turning the browser off deletes). */
export async function countWorkspaceBrowserIdentities(
  db: Db,
  organizationId: string
): Promise<number> {
  const rows = await db
    .select({ id: browserIdentity.id })
    .from(browserIdentity)
    .where(eq(browserIdentity.organizationId, organizationId))
  return rows.length
}

/** Deletes every identity in the workspace, with their sessions: the browser module was turned off (H6). */
export async function deleteWorkspaceBrowserIdentities(
  db: Db,
  organizationId: string
): Promise<number> {
  const rows = await db
    .delete(browserIdentity)
    .where(eq(browserIdentity.organizationId, organizationId))
    .returning({ id: browserIdentity.id })
  return rows.length
}

// --- Eve's browser signing in (G7, G8) ------------------------------------------------------------------------------

/** Whether a saved login is for this host: the same site, or a site the host belongs to (login.example.com). */
export function loginFitsHost(site: string, host: string): boolean {
  const want = siteOf(site)
  const here = siteOf(host)
  return Boolean(want) && (here === want || here.endsWith(`.${want}`))
}

/** The person's saved logins for the host Eve's browser is on, most recently used first; no password. */
export async function vaultLoginsFor(
  db: Db,
  organizationId: string,
  userId: string,
  host: string
): Promise<VaultLoginRecord[]> {
  const { logins } = await listVault(db, organizationId, userId)
  return logins.filter((login) => loginFitsHost(login.site, host))
}

/**
 * Uses the person's approval of a sign-in: true once for a request they approved for this site and account in the
 * last ten minutes, then never again (an approval is good for one sign-in).
 */
export async function useApprovedSignIn(
  db: Db,
  organizationId: string,
  userId: string,
  site: string,
  account: string,
  now: Date = new Date()
): Promise<boolean> {
  const used = await db
    .update(loginRequest)
    .set({ usedAt: now })
    .where(
      and(
        mine(loginRequest, organizationId, userId),
        eq(loginRequest.site, siteOf(site)),
        eq(loginRequest.account, account),
        eq(loginRequest.status, "approved"),
        isNull(loginRequest.usedAt),
        gt(
          loginRequest.decidedAt,
          new Date(now.getTime() - LOGIN_REQUEST_MINUTES * 60_000)
        )
      )
    )
    .returning({ id: loginRequest.id })
  return used.length > 0
}

/**
 * Eve's browser signed in (or failed to): the identity for the site and login shows it on Browser (G8), added the
 * first time; the vault login is marked as used.
 */
export async function recordBrowserSignIn(
  db: Db,
  organizationId: string,
  userId: string,
  input: { site: string; login: string; loginId?: string; ok: boolean },
  now: Date = new Date()
): Promise<void> {
  const site = siteOf(input.site)
  const status = input.ok ? ("signed-in" as const) : ("failed" as const)
  const [found] = await db
    .select({ id: browserIdentity.id })
    .from(browserIdentity)
    .where(
      and(
        mine(browserIdentity, organizationId, userId),
        eq(browserIdentity.site, site),
        eq(browserIdentity.login, input.login)
      )
    )
    .limit(1)
  if (found)
    await db
      .update(browserIdentity)
      .set({ status, lastUsedAt: now })
      .where(eq(browserIdentity.id, found.id))
  else
    await db.insert(browserIdentity).values({
      id: randomUUID(),
      organizationId,
      userId,
      name: site,
      site,
      login: clean(input.login, "login"),
      source: "vault",
      status,
      lastUsedAt: now,
    })
  if (input.ok && input.loginId)
    await db
      .update(vaultItem)
      .set({ lastUsedAt: now })
      .where(
        and(
          mine(vaultItem, organizationId, userId),
          eq(vaultItem.id, input.loginId)
        )
      )
}
