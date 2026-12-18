import { readdir, readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import type { Locator, Page } from "@playwright/test"

import memory from "../messages/screens/memory.en.json" with { type: "json" }
import { expect, signUp, test } from "./people.ts"

// DESIGN.md, «Dialog e drawer»: on a phone every dialog is a sheet from the bottom with its grip on top; a confirmation
// (AlertDialog) stays a centred dialog everywhere. The kit's Dialog decides it, so the showcase's proves the primitive,
// and the app's own dialogs prove nothing bypasses it.

const { F2, F3 } = memory

/** Where the popup sits in the window, and whether its grip shows at its top. */
async function measure(page: Page, popup: Locator) {
  // The sheet slides up and the dialog grows: measure where they land, once two frames agree.
  let last = ""
  await expect
    .poll(async () => {
      const box = JSON.stringify(await popup.boundingBox())
      const settled = box === last
      last = box
      return settled
    }, { intervals: [100] })
    .toBe(true)
  return popup.evaluate((el) => {
    const box = el.getBoundingClientRect()
    const grip = el.querySelector<HTMLElement>("[data-slot=dialog-grip]")
    const gripBox = grip?.getBoundingClientRect()
    return {
      presentation: el.getAttribute("data-presentation"),
      left: box.left,
      right: window.innerWidth - box.right,
      top: box.top,
      bottom: window.innerHeight - box.bottom,
      width: box.width,
      windowWidth: window.innerWidth,
      grip:
        !!grip && !!gripBox && getComputedStyle(grip).display !== "none" && gripBox.height > 0,
      gripFromTop: gripBox ? gripBox.top - box.top : Infinity,
    }
  })
}

async function expectSheet(page: Page, popup: Locator, name: string) {
  await expect(popup, name).toBeVisible()
  const at = await measure(page, popup)
  expect(at.presentation, `${name} presents as a sheet`).toBe("sheet")
  expect(Math.abs(at.bottom), `${name} sits on the bottom edge`).toBeLessThan(1.5)
  expect(Math.abs(at.width - at.windowWidth), `${name} is as wide as the screen`).toBeLessThan(1.5)
  expect(at.grip, `${name} shows its grip`).toBe(true)
  expect(at.gripFromTop, `${name}'s grip is at its top`).toBeLessThan(24)
}

async function expectCentred(page: Page, popup: Locator, name: string) {
  await expect(popup, name).toBeVisible()
  const at = await measure(page, popup)
  expect(at.presentation, `${name} is not a sheet`).not.toBe("sheet")
  expect(Math.abs(at.left - at.right), `${name} is centred`).toBeLessThan(1.5)
  expect(at.bottom, `${name} floats above the bottom edge`).toBeGreaterThan(8)
  expect(at.grip, `${name} has no grip`).toBe(false)
}

test("a dialog is a sheet on a phone and centred on a computer", async ({ page, isMobile }) => {
  await page.goto("/en/showcase")
  await page.getByRole("button", { name: "Rename passkey" }).first().click()
  const dialog = page.getByRole("dialog", { name: "Rename passkey" })
  if (isMobile) await expectSheet(page, dialog, "the dialog")
  else await expectCentred(page, dialog, "the dialog")
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
})

test("a confirmation stays a centred dialog", async ({ page }) => {
  await page.goto("/en/showcase")
  await page.getByRole("button", { name: "Open alert dialog" }).first().click()
  await expectCentred(page, page.getByRole("alertdialog"), "the alert dialog")
})

test("a narrow window with a mouse gets the sheet too", async ({ page, isMobile }) => {
  test.skip(isMobile, "the phone project is the touch case")
  await page.setViewportSize({ width: 600, height: 900 })
  await page.goto("/en/showcase")
  await page.getByRole("button", { name: "Rename passkey" }).first().click()
  const dialog = page.getByRole("dialog", { name: "Rename passkey" })
  await expectSheet(page, dialog, "the dialog at 600")
})

test("the app's dialogs are sheets on a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the computer's are measured in the screens' tests")
  await signUp(page)
  // Opened from a button.
  await page.goto("/en/settings/team-memory")
  await page.getByRole("button", { name: F2.add }).first().click()
  const add = page.getByRole("dialog", { name: F2.addTitle })
  await expectSheet(page, add, "the team memory dialog")
  await page.keyboard.press("Escape")
  await expect(add).toBeHidden()
  // Opened by its address, rendered open before the browser knows the width.
  await page.goto("/en/settings/memory/import")
  await expectSheet(page, page.getByRole("dialog", { name: F3.title }), "the import dialog")
})

test("no screen asks for a centred dialog or skips the kit's", async () => {
  const root = fileURLToPath(new URL("../", import.meta.url))
  const files = (await readdir(root, { recursive: true }))
    .filter((file) => /\.tsx?$/.test(file) && !/(^|\/)(node_modules|\.next|e2e)\//.test(file))
  const found: string[] = []
  for (const file of files) {
    const text = await readFile(root + file, "utf8")
    if (/presentation=["{]\s*["']?dialog/.test(text))
      found.push(`${file}: presentation="dialog" (DESIGN.md, «Dialog e drawer»)`)
    if (/from ["']@ui-sdk\/react\/(dialog|drawer|alert-dialog)["']/.test(text))
      found.push(`${file}: the SDK's dialog, not the kit's`)
  }
  expect(found).toEqual([])
})
