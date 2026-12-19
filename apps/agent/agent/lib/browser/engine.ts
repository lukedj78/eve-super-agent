import { randomUUID } from "node:crypto"

import type { Browser, Page } from "playwright-core"

// The browser Eve drives (D1, E13). One engine is chosen from the environment:
//   BROWSERBASE_API_KEY (and BROWSERBASE_PROJECT_ID)  a browser at Browserbase, with its live view for D1 and D2; paid,
//                                                     so it runs only once the owner sets the key.
//   EVE_BROWSER=local                                 a Chromium on this machine, for development and the tests; no live
//                                                     view, and it lives only as long as this process.
//   neither                                           no browser: the browser tools are not offered.
// A browser is kept open between steps: in this process while it runs, and at Browserbase (kept alive) so the next step
// can connect to it again from another process. It ends when the task ends, or on its own after fifteen minutes.

export type EngineKind = "browserbase" | "local"

const BROWSERBASE = () =>
  (process.env.BROWSERBASE_API_URL ?? "https://api.browserbase.com").replace(
    /\/+$/,
    ""
  )
const LIFETIME_SECONDS = 900

export function browserEngine(): EngineKind | null {
  if (process.env.BROWSERBASE_API_KEY) return "browserbase"
  if (process.env.EVE_BROWSER === "local") return "local"
  return null
}

/** The browsers this process holds, by their id. */
const held = new Map<string, { browser: Browser; page: Page }>()

async function chromium() {
  return (await import("playwright-core")).chromium
}

async function browserbase(path: string, init: RequestInit = {}) {
  const response = await fetch(`${BROWSERBASE()}${path}`, {
    ...init,
    headers: {
      "x-bb-api-key": process.env.BROWSERBASE_API_KEY ?? "",
      "content-type": "application/json",
      ...init.headers,
    },
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok)
    throw new BrowserUnavailable(
      `The browser service answered ${response.status}.`
    )
  return (await response.json()) as Record<string, unknown>
}

export class BrowserUnavailable extends Error {
  constructor(message: string) {
    super(message)
    this.name = "BrowserUnavailable"
  }
}

/** The screen Eve works on: 16:10, as the task's page draws it (D1, D2). */
const VIEWPORT = { width: 1280, height: 800 }

async function firstPage(browser: Browser): Promise<Page> {
  const context = browser.contexts()[0] ?? (await browser.newContext())
  return context.pages()[0] ?? (await context.newPage())
}

/** Opens a new browser; its id, and the address of its live view when the engine has one. */
export async function openBrowser(): Promise<{
  remoteId: string
  liveUrl: string | null
}> {
  const engine = browserEngine()
  if (engine === "local") {
    const browser = await (
      await chromium()
    ).launch({
      headless: true,
      ...(process.env.EVE_BROWSER_EXECUTABLE
        ? { executablePath: process.env.EVE_BROWSER_EXECUTABLE }
        : {}),
    })
    const remoteId = `local-${randomUUID()}`
    const context = await browser.newContext({ viewport: VIEWPORT })
    held.set(remoteId, { browser, page: await context.newPage() })
    return { remoteId, liveUrl: null }
  }
  if (engine !== "browserbase")
    throw new BrowserUnavailable("No browser is set up for Eve.")
  const projectId = process.env.BROWSERBASE_PROJECT_ID
  const body = (keepAlive: boolean) =>
    JSON.stringify({
      ...(projectId ? { projectId } : {}),
      timeout: LIFETIME_SECONDS,
      browserSettings: { viewport: VIEWPORT },
      ...(keepAlive ? { keepAlive: true } : {}),
    })
  // Kept alive when the plan allows it, so a later step can connect again; otherwise for as long as this process holds it.
  const created = await browserbase("/v1/sessions", {
    method: "POST",
    body: body(true),
  }).catch(() =>
    browserbase("/v1/sessions", { method: "POST", body: body(false) })
  )
  const remoteId = String(created.id ?? "")
  const connectUrl = String(created.connectUrl ?? "")
  if (!remoteId || !connectUrl)
    throw new BrowserUnavailable("The browser service sent no browser.")
  const browser = await (await chromium()).connectOverCDP(connectUrl)
  held.set(remoteId, { browser, page: await firstPage(browser) })
  const live = await browserbase(
    `/v1/sessions/${encodeURIComponent(remoteId)}/debug`
  ).catch(() => null)
  const liveUrl =
    typeof live?.debuggerFullscreenUrl === "string"
      ? live.debuggerFullscreenUrl
      : null
  return { remoteId, liveUrl }
}

/** The page of a browser opened before: held here, or connected again at Browserbase while it still runs. */
export async function pageOf(remoteId: string): Promise<Page> {
  const kept = held.get(remoteId)
  if (kept && kept.browser.isConnected()) return kept.page
  held.delete(remoteId)
  if (remoteId.startsWith("local-") || browserEngine() !== "browserbase")
    throw new BrowserUnavailable("The browser of this task has closed.")
  const session = await browserbase(
    `/v1/sessions/${encodeURIComponent(remoteId)}`
  )
  if (session.status !== "RUNNING" || typeof session.connectUrl !== "string")
    throw new BrowserUnavailable("The browser of this task has closed.")
  const browser = await (await chromium()).connectOverCDP(session.connectUrl)
  const page = await firstPage(browser)
  held.set(remoteId, { browser, page })
  return page
}

/** Ends a browser: closed here, and released at Browserbase. Never fails. */
export async function closeBrowser(remoteId: string): Promise<void> {
  const kept = held.get(remoteId)
  held.delete(remoteId)
  await kept?.browser.close().catch(() => {})
  if (!remoteId.startsWith("local-") && browserEngine() === "browserbase")
    await browserbase(`/v1/sessions/${encodeURIComponent(remoteId)}`, {
      method: "POST",
      body: JSON.stringify({
        status: "REQUEST_RELEASE",
        ...(process.env.BROWSERBASE_PROJECT_ID
          ? { projectId: process.env.BROWSERBASE_PROJECT_ID }
          : {}),
      }),
    }).catch(() => {})
}
