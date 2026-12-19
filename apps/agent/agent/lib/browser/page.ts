import type { Page } from "playwright-core"

import { BrowserUnavailable } from "./engine"

// What Eve sees of a page and does on it. Reading numbers the page's controls (links, buttons, fields) so the model can
// name one by its number; acting finds that control again by the number written on it. A password field is never typed
// into: the person takes the screen over for that (D2). Only http and https pages open.

export type Control = {
  n: number
  kind: string
  label: string
  value?: string
}

export type PageView = {
  url: string
  title: string
  text: string
  controls: Control[]
}

const TEXT_MAX = 6000
const CONTROLS_MAX = 80
const STEP_TIMEOUT_MS = 30_000

export async function goTo(page: Page, address: string): Promise<void> {
  let url: URL
  try {
    url = new URL(address)
  } catch {
    throw new BrowserUnavailable("That is not a web address.")
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new BrowserUnavailable("Eve opens only web pages (http or https).")
  await page.goto(url.href, {
    waitUntil: "domcontentloaded",
    timeout: STEP_TIMEOUT_MS,
  })
}

export async function readPage(page: Page): Promise<PageView> {
  const seen = await page.evaluate(
    ({ textMax, controlsMax }) => {
      const visible = (el: Element) => {
        const box = el.getBoundingClientRect()
        const style = window.getComputedStyle(el)
        return (
          box.width > 0 &&
          box.height > 0 &&
          style.visibility !== "hidden" &&
          style.display !== "none"
        )
      }
      const words = (value: string | null | undefined) =>
        (value ?? "").replace(/\s+/g, " ").trim().slice(0, 120)
      document
        .querySelectorAll("[data-eve-n]")
        .forEach((el) => el.removeAttribute("data-eve-n"))
      const found: {
        n: number
        kind: string
        label: string
        value?: string
      }[] = []
      const all = document.querySelectorAll(
        'a[href], button, input:not([type="hidden"]), textarea, select, [role="button"], [role="link"], [contenteditable="true"]'
      )
      for (const el of Array.from(all)) {
        if (found.length >= controlsMax) break
        if (!visible(el)) continue
        const input = el as HTMLInputElement
        const tag = el.tagName.toLowerCase()
        const kind =
          tag === "input"
            ? input.type === "password"
              ? "password"
              : input.type === "checkbox" || input.type === "radio"
                ? input.type
                : input.type === "submit" || input.type === "button"
                  ? "button"
                  : "field"
            : tag === "textarea"
              ? "field"
              : tag === "select"
                ? "select"
                : tag === "a" || el.getAttribute("role") === "link"
                  ? "link"
                  : "button"
        const labelled = el.id
          ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)
          : null
        const label = words(
          el.getAttribute("aria-label") ||
            labelled?.textContent ||
            (el as HTMLElement).innerText ||
            input.placeholder ||
            input.name ||
            el.getAttribute("title") ||
            (tag === "input" ? input.value : "")
        )
        const n = found.length + 1
        el.setAttribute("data-eve-n", String(n))
        found.push({
          n,
          kind,
          label: label || kind,
          ...(kind === "field" && input.value && input.type !== "password"
            ? { value: words(input.value) }
            : {}),
        })
      }
      return {
        title: document.title.slice(0, 200),
        text: (document.body?.innerText ?? "")
          .replace(/[ \t]+/g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim()
          .slice(0, textMax),
        controls: found,
      }
    },
    { textMax: TEXT_MAX, controlsMax: CONTROLS_MAX }
  )
  return { url: page.url(), ...seen }
}

export type Action =
  | { action: "click"; n: number }
  | { action: "type"; n: number; value: string }
  | { action: "select"; n: number; value: string }
  | { action: "press"; n: number; value: string }

/** Does one thing on a control the last read numbered, and waits for the page to settle. */
export async function act(page: Page, step: Action): Promise<Control | null> {
  const target = page.locator(`[data-eve-n="${step.n}"]`).first()
  if ((await target.count()) === 0)
    throw new BrowserUnavailable(
      `There is no control ${step.n} on the page now. Read the page again.`
    )
  if (
    step.action !== "click" &&
    (await target.getAttribute("type"))?.toLowerCase() === "password"
  )
    throw new BrowserUnavailable(
      "Eve does not type passwords. Ask the person to take the screen over for this step."
    )
  const label =
    (await target.getAttribute("aria-label")) ??
    ((await target.innerText().catch(() => "")) || null)
  if (step.action === "click") await target.click({ timeout: STEP_TIMEOUT_MS })
  else if (step.action === "type")
    await target.fill(step.value, { timeout: STEP_TIMEOUT_MS })
  else if (step.action === "select")
    await target.selectOption(
      { label: step.value },
      { timeout: STEP_TIMEOUT_MS }
    )
  else await target.press(step.value, { timeout: STEP_TIMEOUT_MS })
  await page
    .waitForLoadState("domcontentloaded", { timeout: 10_000 })
    .catch(() => {})
  return label
    ? { n: step.n, kind: step.action, label: label.slice(0, 120) }
    : null
}

/** A picture of what is on screen, as a JPEG small enough to keep. */
export async function screenshot(page: Page): Promise<Uint8Array> {
  const first = await page.screenshot({ type: "jpeg", quality: 60 })
  if (first.byteLength <= 600 * 1024) return first
  return page.screenshot({ type: "jpeg", quality: 30 })
}

const VISIBLE = ":visible"
const USERNAME =
  'input[autocomplete="username"], input[type="email"], input[name*="user" i], input[name*="email" i], input[name*="login" i], input[id*="user" i], input[id*="email" i], input[type="text"]'

/**
 * Signs in on the page with a saved login (G7): the username field, then the password field (waiting for it when the
 * site asks for the username first), then Enter. The password goes from the vault to the page and nowhere else: never
 * to the model, the log or a screenshot's label. False when the page has no login form.
 */
export async function fillLogin(
  page: Page,
  login: { username: string; password: string }
): Promise<boolean> {
  const password = page.locator(`input[type="password"]${VISIBLE}`).first()
  const user = page
    .locator(
      USERNAME.split(", ")
        .map((s) => `${s}${VISIBLE}`)
        .join(", ")
    )
    .first()
  if (!(await password.count())) {
    // A two-step sign-in: the username first, then the password on the next screen.
    if (!(await user.count())) return false
    await user.fill(login.username, { timeout: 5_000 })
    await user.press("Enter")
    const next = await password
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false)
    if (!next) return false
  } else if (await user.count()) {
    await user.fill(login.username, { timeout: 5_000 })
  }
  await password.fill(login.password, { timeout: 5_000 })
  await password.press("Enter")
  await page
    .waitForLoadState("domcontentloaded", { timeout: 10_000 })
    .catch(() => {})
  await page.waitForTimeout(500)
  return true
}

/** Whether the page still asks for a password: the sign-in did not go through. */
export async function asksForPassword(page: Page): Promise<boolean> {
  return (await page.locator(`input[type="password"]${VISIBLE}`).count()) > 0
}
