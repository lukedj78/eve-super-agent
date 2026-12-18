import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { test as base, expect, type Page } from "@playwright/test"

import en from "../messages/en.json" with { type: "json" }
import { appLog } from "./env.ts"

export { en, expect }

/** Better Auth limits requests per address: each person comes from their own, as they would outside a test. */
async function ownAddress(page: Page) {
  const part = () => 1 + Math.floor(Math.random() * 250)
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": `10.${part()}.${part()}.${part()}`,
  })
}

export const test = base.extend({
  page: async ({ page }, provide) => {
    await ownAddress(page)
    await provide(page)
  },
})

export const newEmail = () => `person-${randomUUID().slice(0, 8)}@e2e.test`

/** The last sign-in code sent to this address, read from the email the app printed. */
export async function codeFor(email: string): Promise<string> {
  let code = ""
  await expect
    .poll(async () => {
      const printed = (await readFile(appLog, "utf8")).split("[email] to ")
      const last = printed.filter((text) => text.startsWith(`${email}:`)).at(-1)
      return (code = /\n(\d{6})\n/.exec(last ?? "")?.[1] ?? "")
    })
    .toMatch(/^\d{6}$/)
  return code
}

async function post(page: Page, path: string, data: unknown) {
  const response = await page.request.post(`/api/auth${path}`, { data })
  expect(response.ok(), `${path}: ${response.status()}`).toBe(true)
}

/** Signs a new person in without the pages (access.e2e.ts goes through those); `workspace: null` leaves them without. */
export async function signUp(
  page: Page,
  {
    workspace = "Acme Studio",
    email = newEmail(),
  }: { workspace?: string | null; email?: string } = {}
) {
  await ownAddress(page)
  await post(page, "/email-otp/send-verification-otp", {
    email,
    type: "sign-in",
  })
  await post(page, "/sign-in/email-otp", {
    email,
    otp: await codeFor(email),
    name: "Maya Rossi",
  })
  if (workspace !== null)
    await post(page, "/organization/create", {
      name: workspace,
      slug: `w-${randomUUID().slice(0, 8)}`,
    })
  return { email }
}

/** Types a message in the composer and sends it with Enter. */
export async function send(page: Page, text: string) {
  const field = page.getByRole("textbox", { name: en.Chat.composer.label })
  await field.fill(text)
  await field.press("Enter")
}
