import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"

import admin from "../messages/screens/admin.en.json" with { type: "json" }
import browserScreens from "../messages/screens/browser.en.json" with { type: "json" }
import channels from "../messages/screens/channels.en.json" with { type: "json" }
import chat from "../messages/screens/chat.en.json" with { type: "json" }
import knowledge from "../messages/screens/knowledge.en.json" with { type: "json" }
import settings from "../messages/screens/settings.en.json" with { type: "json" }
import memory from "../messages/screens/memory.en.json" with { type: "json" }
import support from "../messages/screens/support.en.json" with { type: "json" }
import voice from "../messages/screens/voice.en.json" with { type: "json" }
import work from "../messages/screens/work.en.json" with { type: "json" }
import workruns from "../messages/screens/workruns.en.json" with { type: "json" }
import { baseURL } from "./env.ts"
import { codeFor, en, expect, newEmail, send, signUp, test } from "./people.ts"

const C1 = voice.C1
const C2 = voice.C2
const { D1, D2 } = browserScreens
const {
  B1,
  B2,
  B4,
  B5,
  B6,
  B7,
  B8,
  B9,
  B10,
  B11,
  B12,
  B13,
  B14,
  B15,
  B16,
  B17,
} = chat
const { K1, K2, K3 } = support
const { I9 } = channels
const { E1, E2, E3, E10, E12, E13, E15, E16 } = work
const { E4, E5, E6, E7, E8, E9, E11 } = workruns
const { F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, F11 } = memory
const { H2, H3, H4, H5, H6, H7, H8, H9, H10, H11, H12, H13 } = admin
const { G2, G3, G5, G6, G8, G9 } = settings
const { N1, N2, N3, N5, N6, N7, N8, N9, N10, N11 } = knowledge

/**
 * Every screen, in both themes and at both widths (the two projects of playwright.config.ts): axe finds no WCAG 2.1 AA
 * violation, and nothing sticks out of the window sideways. A new screen is one more line here.
 */
const PUBLIC = [
  "/en",
  "/it",
  "/en/sign-in",
  "/it/sign-in",
  "/en/sign-up",
  // J1: an address the app does not have.
  "/en/no-such-page",
  "/it/no-such-page",
  // A5: an invitation that does not exist.
  "/en/invite/no-such-invitation",
  // A11 and A6: a lost passkey, and a sign-in that failed on its way back.
  "/en/sign-in/recover",
  "/en/auth/error?error=invalid_token",
  // A4: signing in by text, waiting for the message.
  "/en/sign-in/phone",
]

/** A badge that says exactly these words, on screen (a list draws a table on a computer and rows on a phone). */
const badge = (page: Page, words: string) =>
  page
    .locator('[data-slot="badge"]')
    .filter({ hasText: new RegExp(`^${words}$`) })
    .filter({ visible: true })

async function check(page: Page, name: string) {
  // Next streams a page's metadata after its body: the title can land a moment after the page shows.
  await page.waitForFunction(() => document.title.trim().length > 0)
  // A fade in progress is measured half transparent, and fails on contrast for no reason. A dialog's sheet on a phone
  // follows its scroll (a ScrollTimeline), which runs as long as the sheet is open: only the clock's animations end.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState !== "running" ||
          !(a.timeline instanceof DocumentTimeline) ||
          a.effect?.getComputedTiming().endTime === Infinity
      )
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  const found = violations.flatMap(({ id, nodes }) =>
    nodes.map(
      (node) => `${id}: ${node.target.join(" ")} ${node.any[0]?.message ?? ""}`
    )
  )
  expect.soft(found, `axe on ${name}`).toEqual([])
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  )
  expect.soft(sideways, `${name} is wider than the window`).toBeLessThan(1)
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme })

    test("the public pages", async ({ page }) => {
      for (const path of PUBLIC) {
        await page.goto(path)
        await expect(page.locator("html")).toHaveClass(new RegExp(colorScheme))
        await check(page, path)
      }
    })

    test("the showcase", async ({ page }) => {
      await page.goto("/en/showcase")
      await check(page, "/en/showcase")
    })

    test("the code, passkey and workspace pages", async ({ page }) => {
      const email = newEmail()
      await page.goto("/en/sign-in")
      await page.getByLabel(en.Auth.signIn.email).fill(email)
      await page.getByRole("button", { name: en.Auth.signIn.sendCode }).click()
      await expect(
        page.getByRole("heading", { name: en.Auth.code.title })
      ).toBeVisible()
      await codeFor(email)
      await check(page, "the code page")
      await page.getByRole("button", { name: en.Auth.code.verify }).click()
      await expect(page.getByText(en.Auth.errors.incompleteCode)).toBeVisible()
      await check(page, "the code page with an error")
      await page.goto("/en/sign-in/passkey")
      await check(page, "the passkey page")
      await page.goto("/en/sign-up/workspace")
      await check(page, "the workspace page")
    })

    test("the chat, empty and with a conversation", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/chat")
      await expect(
        page.getByRole("textbox", { name: en.Chat.composer.label })
      ).toBeVisible()
      await check(page, "the empty chat")
      // The shell is exactly as tall as the window: the page itself never scrolls.
      const tall = await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight
      )
      expect.soft(tall, "the shell is taller than the window").toBeLessThan(1)
      await send(page, "Plan the spring launch")
      await expect(
        page.getByText("You asked: Plan the spring launch")
      ).toBeVisible()
      await check(page, "the chat with a conversation")
    })

    test("deleting a chat from the list asks first", async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, "on a phone the list lives in the sidebar sheet")
      await signUp(page)
      await page.goto("/en/chat")
      await send(page, "Plan the spring launch")
      const list = page.getByRole("navigation", { name: en.Chat.list.label })
      const row = list.getByRole("link", { name: /Plan the spring launch/ })
      await expect(row).toBeVisible()
      await row.hover()
      await list
        .getByRole("button", {
          name: en.Chat.list.actions.replace(
            "{title}",
            "Plan the spring launch"
          ),
        })
        .click()
      await page.getByRole("menuitem", { name: en.Chat.list.delete }).click()
      const dialog = page.getByRole("alertdialog")
      await expect(dialog).toBeVisible()
      await check(page, "the delete confirmation")
      await dialog.getByRole("button", { name: en.Chat.list.delete }).click()
      await expect(list.getByText(en.Chat.list.emptyTitle)).toBeVisible()
    })

    test("the user menu and the sidebar sheet", async ({ page, isMobile }) => {
      await signUp(page)
      await page.goto("/en/chat")
      if (isMobile) {
        // One menu button opens the sidebar as a sheet: the Chat group, the recent chats, the user menu at the foot.
        await page
          .getByRole("button", { name: en.App.toggleSidebar })
          .first()
          .click()
        await expect(
          page.getByRole("dialog").getByText(en.Chat.list.emptyTitle)
        ).toBeVisible()
        await check(page, "the sidebar sheet")
      }
      const account = page.getByRole("button", { name: /Maya Rossi/ })
      await account.click()
      await expect(
        page.getByRole("menuitemradio", { name: en.UserMenu.themes.dark })
      ).toBeVisible()
      await check(page, "the user menu")
      await page.getByRole("menuitem", { name: en.UserMenu.profile }).click()
      await expect(page).toHaveURL(/\/settings\/profile$/)
      if (isMobile && !(await account.isVisible())) {
        await page
          .getByRole("button", { name: en.App.toggleSidebar })
          .first()
          .click()
      }
      await account.click()
      await page.getByRole("menuitem", { name: en.UserMenu.signOut }).click()
      await expect(page).toHaveURL(/\/sign-in$/)
    })

    test("the settings pages", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/settings/profile")
      await expect(
        page.getByRole("heading", { name: en.Settings.profile.title })
      ).toBeVisible()
      await check(page, "the profile page")
      await page.getByLabel(en.Settings.profile.name).fill("")
      await page.getByRole("button", { name: en.Settings.save }).click()
      await expect(
        page.getByText(en.Settings.errors.nameRequired)
      ).toBeVisible()
      await check(page, "the profile page with an error")
      await page.goto("/en/settings/appearance")
      await expect(
        page.getByRole("heading", { name: en.Settings.appearance.title })
      ).toBeVisible()
      await check(page, "the appearance page")
      await page.goto("/en/settings/security")
      await expect(
        page.getByRole("heading", { name: en.Settings.security.title })
      ).toBeVisible()
      // No passkey yet: the empty state, and this device in the sessions.
      await expect(
        page
          .getByText(en.Settings.security.noPasskeys)
          .filter({ visible: true })
      ).toBeVisible()
      await check(page, "the security page")
    })

    test("the members page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/members")
      await expect(
        page.getByRole("heading", { name: en.Admin.members.title })
      ).toBeVisible()
      await check(page, "the members page")
      await page.getByRole("button", { name: en.Admin.members.invite }).click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(en.Admin.invite.email).fill("not an address")
      await dialog.getByRole("button", { name: en.Admin.invite.send }).click()
      await expect(dialog.getByText(en.Admin.errors.invalidEmail)).toBeVisible()
      await check(page, "the invite dialog with an error")
      const email = newEmail()
      await dialog.getByLabel(en.Admin.invite.email).fill(email)
      await dialog.getByRole("button", { name: en.Admin.invite.send }).click()
      await expect(dialog).toBeHidden()
      // A row on a computer, a card on a phone.
      await expect(
        page
          .getByRole("rowheader", { name: email, exact: true })
          .or(page.getByRole("heading", { name: email, exact: true }))
      ).toBeVisible()
      await page
        .getByRole("tab", { name: en.Admin.members.tabInvitations })
        .click()
      await check(page, "the open invitations")
      await page.getByRole("tab", { name: en.Admin.members.tabRoles }).click()
      await check(page, "the roles")
    })

    test("the integrations page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/settings/integrations")
      await expect(page.getByRole("heading", { name: G2.title })).toBeVisible()
      await expect(page.getByText(G2.emptyTitle)).toBeVisible()
      // No OAuth app on the test server: every service says so, and none offers Connect.
      await expect(page.getByText(G2.notConfigured)).toHaveCount(7)
      await expect(page.getByRole("button", { name: G2.connect })).toHaveCount(
        0
      )
      await check(page, "the integrations page, nothing set up")
      // Starting a connection anyway comes back with the reason, and the address forgets it.
      await page.goto("/api/integrations/gmail/start?locale=en")
      await expect(
        page.getByText(
          G2.notice.notConfigured.replace("{service}", G2.service.gmail.name)
        )
      ).toBeVisible()
      await expect(page).toHaveURL(/\/en\/settings\/integrations$/)
      await check(page, "the integrations page with a notice")
    })

    test("the setup page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/setup")
      await expect(page.getByRole("heading", { name: G5.title })).toBeVisible()
      // The test server lets anyone sign up and knows its address; nothing is connected yet.
      await expect(
        page.getByText(G5.steps.protect.failedTitle).first()
      ).toBeVisible()
      await expect(page.getByText(G5.steps.github.waiting)).toBeVisible()
      await expect(
        page.getByText(
          G5.progress.replace("{passed}", "1").replace("{total}", "4")
        )
      ).toBeVisible()
      await check(page, "the setup page")
      await page.getByRole("button", { name: G5.help }).first().click()
      await expect(page.getByRole("heading", { name: G2.title })).toBeVisible()
    })

    test("the agent number page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/settings/channels/number")
      await expect(page.getByRole("heading", { name: G6.title })).toBeVisible()
      // The test server owns a few numbers (e2e/stack.ts): a new person gets the next free one.
      await expect(
        page.getByText(/^\+1 \(202\) 555-01\d\d$/).first()
      ).toBeVisible()
      await expect(
        page.getByText(G6.numberHintNoPhone).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the agent number page")
      const calls = page.getByRole("switch", { name: G6.calls })
      await expect(calls).not.toBeChecked()
      await calls.click()
      await expect(calls).toBeChecked()
      await page.waitForLoadState("networkidle")
      await page.reload()
      await expect(page.getByRole("switch", { name: G6.calls })).toBeChecked()
      const card = await page.request.get("/api/agent-number/card")
      expect(card.status()).toBe(200)
      expect(card.headers()["content-type"]).toContain("text/vcard")
      expect(await card.text()).toMatch(/TEL;TYPE=CELL:\+1202555\d{4}/)
      await page
        .getByRole("button", { name: `${G6.addPhone}: ${G6.yourPhone}` })
        .click()
      await expect(page.getByRole("heading", { name: G3.title })).toBeVisible()
      // A phone saved in Agent context is not enough (T6 defect, M-14): the page asks to prove it with a code texted
      // from it, and shows the code once asked for.
      await page
        .getByRole("textbox", { name: G3.phone })
        .fill("+44 7700 900123")
      await page.getByRole("button", { name: G3.save }).click()
      await expect(page.getByText(G3.savedTitle)).toBeVisible()
      await page.goto("/en/settings/channels/number")
      const title = G6.verifyTitle.replace("{phone}", "+44 7700 900123")
      // In the page itself: a phone can still hold the page it came from for a moment while it leaves.
      const main = page.getByRole("main")
      await expect(main.getByText(title)).toBeVisible()
      await expect(
        main.getByText(G6.phoneUnverified.replace("{phone}", "+44 7700 900123"))
      ).toBeVisible()
      await main.getByRole("button", { name: G6.getCode }).click()
      await expect(main.getByText(/^\d{6}$/)).toBeVisible()
      await expect(
        main.getByRole("button", { name: G6.textCode })
      ).toBeVisible()
      await check(page, "the agent number page, proving the phone")
    })

    test("the vault page", async ({ page }) => {
      // Signed in a moment ago: the vault is open for fifteen minutes.
      await signUp(page)
      await page.goto("/en/settings/vault")
      await expect(
        page.getByRole("heading", { name: G9.title, exact: true })
      ).toBeVisible()
      // In the page itself: a phone can still hold the page it came from for a moment while it leaves.
      await expect(
        page.getByRole("main").getByText(G9.privateTitle)
      ).toBeVisible()
      await expect(
        page.getByText(G9.emptyTitle).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the vault page, empty")
      await page.getByRole("button", { name: G9.importAction }).click()
      await page.locator('input[type="file"]').setInputFiles({
        name: "passwords.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(
          "name,url,username,password\nShop,https://shop.example,ada@example.com,s3cret-one\nBroken,https://x.example,,\n"
        ),
      })
      await expect(page.getByText(G9.importResult.imported)).toBeVisible()
      await check(page, "the vault page after an import")
      await page.getByRole("tab", { name: G9.tab.cards }).click()
      await page.getByRole("button", { name: G9.add }).click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(G9.fields.cards.brand).fill("Visa")
      await dialog.getByLabel(G9.fields.cards.last4).fill("4242")
      await dialog.getByLabel(G9.fields.cards.holder).fill("Ada Park")
      await dialog.getByLabel(G9.fields.cards.expires).fill("13/28")
      await dialog.getByRole("button", { name: G9.save }).click()
      await expect(dialog.getByText(G9.errors.expires)).toBeVisible()
      await check(page, "the vault's card form with an error")
      await dialog.getByLabel(G9.fields.cards.expires).fill("08/28")
      await dialog
        .getByRole("checkbox", { name: G9.fields.cards.primary })
        .click()
      await dialog.getByRole("button", { name: G9.save }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText(
          G9.cardEnding.replace("{brand}", "Visa").replace("{last4}", "4242")
        )
      ).toBeVisible()
      // The page never holds a password.
      expect(await page.content()).not.toContain("s3cret-one")
      await page.getByRole("tab", { name: G9.tab.logins }).click()
      await page
        .getByRole("button", {
          name: G9.editNamed.replace("{name}", "shop.example"),
        })
        .filter({ visible: true })
        .click()
      await dialog.getByRole("button", { name: G9.delete }).click()
      await dialog.getByRole("button", { name: G9.delete }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText(G9.sectionEmpty)).toBeVisible()
    })

    test("the browser page and turning the browser off", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/settings/browser")
      await expect(
        page.getByRole("heading", { name: G8.title, exact: true })
      ).toBeVisible()
      await expect(page.getByText(G8.emptyTitle)).toBeVisible()
      await expect(page.getByText(G8.notSetUp)).toBeVisible()
      await check(page, "the browser page, empty")
      await page.getByRole("button", { name: G8.connect }).click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(G8.managerVault).fill("Work vault")
      await dialog
        .getByLabel(G8.managerToken)
        .fill("ops_made-up-token-for-the-browser-test")
      await dialog.getByRole("button", { name: G8.connect }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText(G8.managerHint.replace("{vault}", "Work vault"))
      ).toBeVisible()
      await page.getByRole("button", { name: G8.add }).first().click()
      await dialog.getByLabel(G8.identityName).fill("Work account")
      await dialog.getByLabel(G8.site).fill("billing.example")
      await dialog.getByLabel(G8.account).fill("ada@example.com")
      await dialog.getByRole("button", { name: G8.add }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText("Work account").filter({ visible: true })
      ).toBeVisible()
      await check(page, "the browser page with an identity")
      const ask = page.getByRole("switch", { name: G8.askSignIn })
      await ask.click()
      await expect(ask).not.toBeChecked()
      await page.waitForLoadState("networkidle")
      await page.reload()
      await expect(
        page.getByRole("switch", { name: G8.askSignIn })
      ).not.toBeChecked()
      // Turning the browser off deletes the saved sign-ins, so it asks for the workspace's name first (H6).
      await page.goto("/en/admin/capabilities")
      const browser = page.getByRole("switch", {
        name: H2.modules.browser.name,
      })
      await browser.click()
      await expect(browser).toBeChecked()
      await page.reload()
      await page.getByRole("switch", { name: H2.modules.browser.name }).click()
      const confirm = page.getByRole("alertdialog")
      await expect(confirm).toBeVisible()
      const turnOff = confirm.getByRole("button", { name: H6.confirm })
      await expect(turnOff).toBeDisabled()
      await check(page, "the confirmation to turn the browser off")
      await confirm.getByRole("textbox").fill("Acme Studio")
      await turnOff.click()
      await expect(
        page.getByText(H6.doneTitle.replace("{name}", H2.modules.browser.name))
      ).toBeVisible()
      await page.goto("/en/settings/browser")
      await expect(page.getByText(G8.emptyTitle)).toBeVisible()
    })

    test("a sign-in approval link that is not the person's", async ({
      page,
    }) => {
      await signUp(page)
      await page.goto("/en/approve/not-a-real-link")
      await expect(
        page.getByRole("heading", { name: en.System.notFound.title })
      ).toBeVisible()
    })

    test("a browser session or handoff that is not the person's", async ({
      page,
    }) => {
      await signUp(page)
      for (const path of [
        "/en/browser/not-a-session",
        "/en/handoff/not-a-link",
      ]) {
        await page.goto(path)
        await expect(
          page.getByRole("heading", { name: en.System.notFound.title })
        ).toBeVisible()
      }
      await check(page, "a handoff link that is not the person's")
    })

    test("the agent context page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/settings/context")
      await expect(page.getByRole("heading", { name: G3.title })).toBeVisible()
      // A copy React is still swapping out can sit hidden beside the page for a moment: only the one shown counts.
      await expect(
        page.getByText(G3.firstVisit).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the agent context page, first visit")
      const field = (name: string) => page.getByRole("textbox", { name })
      await field(G3.agentName).fill("Ada")
      await field(G3.about).fill("Product designer. Short answers, please.")
      await field(G3.birthday).fill("31/02/1990")
      await page.getByRole("button", { name: G3.save }).click()
      await expect(page.getByText(G3.errors.birthday)).toBeVisible()
      await check(page, "the agent context page with an error")
      await field(G3.birthday).fill("12/04/1990")
      await page.getByRole("button", { name: G3.save }).click()
      await expect(page.getByText(G3.savedTitle)).toBeVisible()
      await page.getByRole("switch", { name: G3.useAddress }).click()
      await expect(
        page.getByRole("switch", { name: G3.useAddress })
      ).toBeChecked()
      // Saved: it is all still there after a reload.
      await page.reload()
      await expect(field(G3.agentName)).toHaveValue("Ada")
      await expect(field(G3.birthday)).toHaveValue("12/04/1990")
      await expect(
        page.getByRole("switch", { name: G3.useAddress })
      ).toBeChecked()
      await check(page, "the agent context page")
    })

    test("the model providers page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/providers")
      await expect(page.getByRole("heading", { name: H3.title })).toBeVisible()
      await expect(
        page.getByText(H3.emptyTitle).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the model providers page, empty")
      await page.getByRole("button", { name: H3.add }).first().click()
      const dialog = page.getByRole("dialog", { name: H3.addTitle })
      await dialog.getByRole("button", { name: H3.saveKey }).click()
      await expect(dialog.getByText(H3.errors.empty)).toBeVisible()
      await check(page, "the add provider dialog with an error")
      // A made-up key: the provider refuses it, or cannot be reached from here. Either way it is saved and never shown.
      await dialog.getByLabel(H3.keyLabel).fill("made-up-key-for-browser-tests")
      await dialog.getByRole("button", { name: H3.saveKey }).click()
      await expect(dialog).toBeHidden()
      const anthropic = "Anthropic"
      await expect(
        page.getByText(
          new RegExp(
            `${H3.rejectedTitle.replace("{name}", anthropic)}|${H3.unreachableTitle.replace("{name}", anthropic)}`
          )
        )
      ).toBeVisible({ timeout: 15_000 })
      await expect(page.getByText("made-up-key-for-browser-tests")).toHaveCount(
        0
      )
      await check(page, "the model providers page")
      await page
        .getByRole("button", { name: H3.menu.replace("{name}", anthropic) })
        .filter({ visible: true })
        .click()
      await page.getByRole("menuitem", { name: H3.remove }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: H3.removeConfirm })
        .click()
      await expect(
        page.getByText(H3.emptyTitle).filter({ visible: true })
      ).toBeVisible()
      await page.goto("/en/admin/audit")
      for (const event of [
        H5.events.providerKeySaved,
        H5.events.providerRemoved,
      ])
        await expect(
          page
            .getByText(event.replace("{provider}", anthropic))
            .filter({ visible: true })
        ).toBeVisible()
    })

    test("evals", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/evals")
      await expect(
        page.getByRole("heading", { name: H11.title, exact: true })
      ).toBeVisible()
      await check(page, "evals")
      // Runs start from the command line: the page shows how, and starts nothing.
      await page.getByRole("button", { name: H11.run }).first().click()
      const dialog = page.getByRole("dialog")
      await expect(
        dialog.getByText("pnpm --filter @eve-super-agent/agent eval")
      ).toBeVisible()
      await expect(dialog.getByText(H11.runCost)).toBeVisible()
      await check(page, "how to run the evals")
      await dialog.getByRole("button", { name: H11.close }).last().click()
      await expect(dialog).toBeHidden()
    })

    test("eve templates", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/templates")
      await expect(
        page.getByRole("heading", { name: H13.title, exact: true })
      ).toBeVisible()
      // The map first: the graph, and the panel that says what to do.
      await expect(page.getByText(H13.map.noneTitle)).toBeVisible()
      await check(page, "eve templates, map")
      await page.getByRole("tab", { name: H13.tabs.list }).click()
      await expect(page).toHaveURL(/view=list/)
      await expect(page.getByText(H13.templates.T27.summary)).toBeVisible()
      await check(page, "eve templates")
      // A live screen's row opens its page.
      await expect(
        page.getByRole("link", { name: /K1 Support console/ }).first()
      ).toHaveAttribute("href", "/en/support")
      // Only the templates with web pages; then a search with no match, cleared.
      await page.getByRole("radio", { name: H13.show.web }).click()
      await expect(page).toHaveURL(/show=web/)
      await expect(page.getByText(H13.templates.T1.summary)).toBeHidden()
      await page.getByLabel(H13.search).fill("spreadsheet")
      await expect(page.getByText(H13.nomatchTitle)).toBeVisible()
      await check(page, "eve templates, no match")
      await page.getByRole("button", { name: H13.clear }).click()
      await expect(page.getByText(H13.templates.T1.summary)).toBeVisible()
    })

    test("data roles", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/data-roles")
      await expect(
        page.getByRole("heading", { name: H12.title, exact: true })
      ).toBeVisible()
      await expect(page.getByText(H12.emptyTitle).first()).toBeVisible()
      await check(page, "data roles, empty")
      await page.getByRole("button", { name: H12.add }).first().click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(H12.roleLabel).fill("Owner")
      await dialog
        .getByRole("combobox", { name: H12.source["team-memory"] })
        .click()
      await page.getByRole("option", { name: H12.access.read }).click()
      await check(page, "the add role dialog")
      await dialog.getByRole("button", { name: H12.addConfirm }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText(H12.savedTitle)).toBeVisible()
      // A channel by its Slack name; one Slack would not allow is refused under the field.
      await page.getByRole("button", { name: H12.add }).first().click()
      await dialog.getByRole("radio", { name: H12.channel }).click()
      await dialog.getByLabel(H12.channel, { exact: true }).fill("Support Team")
      await dialog.getByLabel(H12.roleLabel).fill("Support")
      await dialog.getByRole("button", { name: H12.addConfirm }).click()
      await expect(dialog.getByText(H12.errors.channel)).toBeVisible()
      await dialog.getByLabel(H12.channel, { exact: true }).fill("#support")
      await dialog.getByRole("button", { name: H12.addConfirm }).click()
      await expect(dialog).toBeHidden()
      await expect(page).toHaveURL(/show=channels/)
      await expect(
        page.getByText("#support", { exact: true }).filter({ visible: true })
      ).toBeVisible()
      await check(page, "data roles of channels")
      // Saved: still there after a reload, and in the trail.
      await page.reload()
      await page.getByRole("radio", { name: H12.people }).click()
      await expect(
        page.getByText(/Owner/).filter({ visible: true }).first()
      ).toBeVisible()
      await page.goto("/en/admin/audit")
      await expect(
        page
          .getByText(
            H5.events.dataRoleSaved
              .replace("{name}", "#support")
              .replace("{role}", "Support")
          )
          .filter({ visible: true })
      ).toBeVisible()
    })

    test("watched channels", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/watch")
      await expect(
        page.getByRole("heading", { name: H10.title, exact: true })
      ).toBeVisible()
      // A new workspace has no Slack: the page says so and stays usable. Read in the page's main region: while Next streams
      // the page in, its HTML waits in a hidden copy outside it for a moment, and a page-wide match finds both.
      await expect(
        page.getByRole("main").getByText(H10.blocked.slack.title)
      ).toBeVisible()
      await expect(page.getByText(H10.emptyTitle).first()).toBeVisible()
      await check(page, "watched channels, empty")
      await page.getByRole("button", { name: H10.watch }).first().click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(H10.nameLabel, { exact: true }).fill("Acme Ops!")
      await dialog.getByRole("button", { name: H10.watchConfirm }).click()
      await expect(dialog.getByText(H10.errors.name)).toBeVisible()
      await check(page, "the watch dialog with an error")
      await dialog.getByLabel(H10.nameLabel, { exact: true }).fill("#acme-ops")
      await dialog.getByLabel(H10.purposeLabel).fill("Alerts and deploys")
      await dialog.getByRole("button", { name: H10.watchConfirm }).click()
      await expect(
        page.getByText(H10.savedWatch.replace("{name}", "#acme-ops"))
      ).toBeVisible()
      await page.getByRole("combobox", { name: "#acme-ops" }).click()
      await page.getByRole("option", { name: H10.mode.draft }).click()
      await expect(
        page.getByText(
          H10.savedMode
            .replace("{name}", "#acme-ops")
            .replace("{mode}", H10.mode.draft)
        )
      ).toBeVisible()
      await page.getByRole("switch", { name: H10.evidence.metrics }).click()
      await expect(page.getByText(H10.savedRunbook)).toBeVisible()
      await check(page, "watched channels after a change")
      // Saved: still there after a reload, and in the trail.
      await page.reload()
      await expect(
        page.getByRole("combobox", { name: "#acme-ops" })
      ).toContainText(H10.mode.draft)
      await expect(
        page.getByRole("switch", { name: H10.evidence.metrics })
      ).not.toBeChecked()
      await page.goto("/en/admin/audit")
      await expect(
        page
          .getByText(H5.events.watchAdded.replace("{name}", "#acme-ops"))
          .filter({ visible: true })
      ).toBeVisible()
    })

    test("who can use Eve", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/access")
      await expect(
        page.getByRole("heading", { name: H8.title, exact: true })
      ).toBeVisible()
      await check(page, "who can use Eve")
      await page.getByRole("combobox", { name: H8.role.member }).click()
      await page.getByRole("option", { name: H8.level.ask }).click()
      await expect(page.getByText(H8.savedTitle)).toBeVisible()
      await page
        .getByRole("radiogroup", { name: H7.kind.slack.name })
        .getByRole("radio", { name: H8.who.nobody })
        .click()
      await expect(
        page.getByText(
          H8.savedChannel
            .replace("{channel}", H7.kind.slack.name)
            .replace("{who}", H8.who.nobody)
        )
      ).toBeVisible()
      await check(page, "who can use Eve after a change")
      // Saved: still there after a reload, and in the trail.
      await page.reload()
      await expect(
        page.getByRole("combobox", { name: H8.role.member })
      ).toContainText(H8.level.ask)
      // A new workspace has only its owner: no one to list by name yet.
      await page.getByRole("button", { name: H8.add }).first().click()
      await expect(
        page.getByRole("dialog").getByText(H8.noOneToAdd)
      ).toBeVisible()
      await check(page, "the add person dialog with no one to add")
      await page.goto("/en/admin/audit")
      await expect(
        page
          .getByText(
            H5.events.accessRole
              .replace("{role}", H8.role.member)
              .replace("{level}", H8.level.ask)
          )
          .filter({ visible: true })
      ).toBeVisible()
    })

    test("the channels page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/channels")
      await expect(
        page.getByRole("heading", { name: H7.title, exact: true })
      ).toBeVisible()
      await check(page, "the channels page")
      // No Slack app on this server: Set up says which settings it needs.
      await page
        .getByRole("button", {
          name: H7.actionName
            .replace("{action}", H7.action.setup)
            .replace("{name}", H7.kind.slack.name),
        })
        .click()
      const dialog = page.getByRole("dialog", {
        name: H7.setupTitle.replace("{name}", H7.kind.slack.name),
      })
      await expect(dialog.getByText("SLACK_CLIENT_ID")).toBeVisible()
      await check(page, "the set up dialog of a channel")
      await dialog.getByRole("button", { name: H7.close }).last().click()
      await expect(dialog).toBeHidden()
      // The deployment's numbers: Manage shows how many, and opens the agent number page.
      await page
        .getByRole("button", {
          name: H7.actionName
            .replace("{action}", H7.action.connected)
            .replace("{name}", H7.kind.texts.name),
        })
        .click()
      await expect(
        page.getByRole("dialog").getByText("EVE_MESSAGING_NUMBERS", {
          exact: false,
        })
      ).toBeVisible()
      await check(page, "the texts channel dialog")
      await page.getByRole("button", { name: H7.openNumber }).click()
      await expect(page).toHaveURL(/\/settings\/channels\/number$/)
      // Starting an install with no app on the server comes back with the reason.
      await page.goto("/api/channels/slack/start?locale=en")
      await expect(page).toHaveURL(/\/admin\/channels\?failed=slack/)
      await expect(
        page.getByText(H7.errors.notConfigured).filter({ visible: true })
      ).toBeVisible()
    })

    test("the webhooks page and its intake", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/webhooks")
      await expect(
        page.getByRole("heading", { name: H9.title, exact: true })
      ).toBeVisible()
      await expect(page.getByText(H9.emptyTitle).first()).toBeVisible()
      await check(page, "the webhooks page, empty")
      await page.getByRole("button", { name: H9.create }).first().click()
      const dialog = page.getByRole("dialog", { name: H9.createTitle })
      await dialog.getByRole("button", { name: H9.createConfirm }).click()
      await expect(dialog.getByText(H9.errors.name)).toBeVisible()
      await check(page, "the new endpoint dialog with an error")
      await dialog.getByLabel(H9.nameLabel).fill("Deploys")
      await dialog
        .getByLabel(H9.startsLabel)
        .fill("Check the deploy and post the result")
      await dialog.getByRole("button", { name: H9.createConfirm }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText(H9.tokenTitle.replace("{endpoint}", "Deploys"))
      ).toBeVisible()
      await check(page, "the webhooks page with a new token")
      const url = await page
        .getByLabel(H9.address, { exact: true })
        .inputValue()
      const token = await page
        .getByLabel(H9.token, { exact: true })
        .inputValue()
      expect(token).toMatch(/^whk_/)
      // The intake: a wrong token is refused, the right one is received; neither needs a session.
      const call = (secret: string) =>
        page.request.post(url, {
          headers: { authorization: `Bearer ${secret}` },
          data: { title: "Deploy of the web app finished" },
        })
      expect((await call("whk_wrong")).status()).toBe(401)
      expect((await call(token)).status()).toBe(202)
      await page.reload()
      await expect(page.getByText(token)).toHaveCount(0)
      await expect(
        page.getByText("Deploy of the web app finished")
      ).toBeVisible()
      await expect(page.getByText(H9.resultNote.rejected)).toBeVisible()
      await check(page, "the webhooks page with deliveries")
      const menu = () =>
        page
          .getByRole("button", { name: H9.menu.replace("{name}", "Deploys") })
          .filter({ visible: true })
          .click()
      await menu()
      await page.getByRole("menuitem", { name: H9.pause }).click()
      await expect(
        page.getByText(H9.state.paused).filter({ visible: true })
      ).toBeVisible()
      await menu()
      await page.getByRole("menuitem", { name: H9.rotate }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: H9.rotateConfirm })
        .click()
      await expect(
        page.getByText(H9.tokenTitle.replace("{endpoint}", "Deploys"))
      ).toBeVisible()
      expect((await call(token)).status()).toBe(401)
      await menu()
      await page.getByRole("menuitem", { name: H9.delete }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: H9.deleteConfirm })
        .click()
      await expect(page.getByText(H9.emptyTitle).first()).toBeVisible()
      // The list empties at once; the delete lands a moment later.
      await expect.poll(async () => (await call(token)).status()).toBe(404)
      await page.goto("/en/admin/audit")
      for (const event of [
        H5.events.webhookCreated,
        H5.events.webhookPaused,
        H5.events.webhookRotated,
        H5.events.webhookDeleted,
      ])
        await expect(
          page
            .getByText(event.replace("{name}", "Deploys"))
            .filter({ visible: true })
        ).toBeVisible()
    })

    test("the approval policy", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/approvals")
      await expect(page.getByRole("heading", { name: H4.title })).toBeVisible()
      await check(page, "the approval policy")
      await page.getByRole("combobox", { name: H4.action.send.name }).click()
      await page.getByRole("option", { name: H4.rule.owner }).click()
      await expect(
        page.getByText(H4.savedTitle.replace("{action}", H4.action.send.name))
      ).toBeVisible()
      await check(page, "the approval policy after a change")
      // Saved: it is still there after a reload, and in the trail.
      await page.reload()
      await expect(
        page.getByRole("combobox", { name: H4.action.send.name })
      ).toContainText(H4.rule.owner)
      await page.goto("/en/admin/audit")
      await expect(
        page
          .getByText(
            H5.events.approvalRule
              .replace("{action}", H4.action.send.name)
              .replace("{rule}", H4.rule.owner)
          )
          .filter({ visible: true })
      ).toBeVisible()
    })

    test("the voice call page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/voice")
      // Voice is off for a new workspace: the page says so, and the owner is sent to Capabilities.
      await expect(page.getByText(C1.notConfiguredTitle)).toBeVisible()
      await expect(page.getByText(C1.missing.moduleManager)).toBeVisible()
      await check(page, "voice with the module off")
      await page.getByRole("button", { name: C1.openCapabilities }).click()
      await expect(page).toHaveURL(/\/admin\/capabilities/)
      await page.getByRole("switch", { name: H2.modules.voice.name }).click()
      await expect(
        page.getByRole("switch", { name: H2.modules.voice.name })
      ).toBeChecked()
      // With the module on and this deployment's engine (the browser's, EVE_VOICE=browser), a call can start.
      await page.goto("/en/voice")
      await expect(page.getByText(C1.startTitle)).toBeVisible()
      await check(page, "voice ready to call")
      await page.getByRole("button", { name: C1.start }).click()
      await expect(
        page.getByText(C1.status.live, { exact: true })
      ).toBeVisible()
      // What the person says reaches Eve as a chat message; typed here, as a test has no voice.
      await page.getByRole("button", { name: C1.bar.keyboard }).click()
      const say = async (text: string) => {
        await page.getByRole("textbox", { name: C1.bar.message }).fill(text)
        await page.getByRole("button", { name: C1.bar.send }).click()
      }
      await say("What is on today?")
      await expect(
        page.getByText("You asked: What is on today?").filter({ visible: true })
      ).toBeVisible()
      // A step that waits on an approval (C2): only "approve" or "reject" answers it.
      await say("SEND Launch update")
      await expect(page.getByText(C2.waiting)).toBeVisible()
      await say("maybe")
      await expect(
        page.getByText(C2.unclear.replace("{heard}", "maybe"))
      ).toBeVisible()
      await check(page, "a call waiting on an approval")
      await page.getByRole("button", { name: C2.approve, exact: true }).click()
      await expect(page.getByText(C2.approvedByTap)).toBeVisible()
      await expect(
        page.getByText(/^Done:/).filter({ visible: true })
      ).toBeVisible()
      await page.getByRole("button", { name: C1.bar.end, exact: true }).click()
      await expect(
        page.getByText(C1.status.ended, { exact: true })
      ).toBeVisible()
    })

    test("the chat's questions, approvals, memory and failures", async ({
      page,
      context,
    }) => {
      await signUp(page)
      // A question (B8): one choice, sent back, and the card folds into a line.
      await page.goto("/en/chat")
      await send(page, "ASK When should the launch go out?")
      await expect(page.getByRole("heading", { name: B8.title })).toBeVisible()
      await check(page, "a question in the chat")
      await page.getByRole("radio", { name: /This week/ }).check()
      await page.getByRole("button", { name: B8.send }).click()
      await expect(page.getByText("Answered: This week")).toBeVisible()
      await expect(page.getByText(/^Done:/)).toBeVisible()
      // A step that cannot be undone (B6): what and to whom, then approved.
      await send(page, "SEND Launch update")
      const approval = page.getByRole("heading", { name: "Approval needed" })
      await expect(approval).toBeVisible()
      await expect(page.getByText("team@example.com").first()).toBeVisible()
      await check(page, "an approval in the chat")
      await page.getByRole("button", { name: /^Approve/ }).click()
      await expect(page.getByText(B6.approved).first()).toBeVisible()
      // Rejected with one sentence: the card keeps the reason.
      await send(page, "SEND Second update")
      await page.getByRole("button", { name: B6.reject }).click()
      await page
        .getByRole("textbox", { name: B6.reasonLabel })
        .fill("Wait until the pricing review")
      await check(page, "rejecting an approval")
      await page.getByRole("button", { name: B6.sendRejection }).click()
      await expect(
        page.getByText("Wait until the pricing review", { exact: true })
      ).toBeVisible()
      await expect(page.getByText(B6.rejected).first()).toBeVisible()
      // A call that fails says what failed.
      await send(page, "CHECK linen sets")
      await expect(
        page.getByText("· The stock service did not answer")
      ).toBeVisible()
      // Offline (B13): a toast, gone once the network is back.
      await context.setOffline(true)
      await expect(
        page.getByText(B13.offlineTitle, { exact: true })
      ).toBeVisible()
      await check(page, "the chat offline")
      await context.setOffline(false)
      await expect(
        page.getByText(B13.offlineTitle, { exact: true })
      ).toBeHidden()
      // A fact to remember (B12), with "Ask before saving" on.
      await page.goto("/en/settings/memory")
      await page.getByRole("switch", { name: F1.askLabel }).click()
      await expect(
        page.getByRole("switch", { name: F1.askLabel })
      ).toBeChecked()
      await page.goto("/en/chat")
      await send(page, "REMEMBER Prefers updates on Monday mornings")
      await expect(page.getByRole("heading", { name: B12.title })).toBeVisible()
      await check(page, "a fact to remember in the chat")
      await page.getByRole("button", { name: B12.save }).click()
      await expect(
        page.getByRole("heading", { name: B12.savedTitle })
      ).toBeVisible()
      // Undo forgets it, and "Save after all" keeps it again.
      await page.getByRole("button", { name: B12.undo }).click()
      await expect(
        page.getByRole("heading", { name: B12.skippedTitle })
      ).toBeVisible()
      await check(page, "a fact to remember, undone")
      await page.getByRole("button", { name: B12.saveAnyway }).click()
      await expect(
        page.getByRole("heading", { name: B12.savedTitle })
      ).toBeVisible()
      await page.goto("/en/settings/memory")
      await expect(
        page.getByText("Prefers updates on Monday mornings")
      ).toHaveCount(1)
    })

    test("the evidence under a reply and an app to connect", async ({
      page,
      context,
    }) => {
      await signUp(page)
      // The evidence (B5): numbered as the reply cites it; one opens in the app, one on its own page.
      await page.goto("/en/chat")
      await send(page, "CITE How do refunds work?")
      const evidence = page.getByRole("heading", { name: B5.evidence })
      await expect(evidence).toBeVisible()
      await expect(page.getByText("Refunds are open for 30 days")).toBeVisible()
      await expect(
        page.getByRole("link", { name: "Open Refund policy" })
      ).toHaveAttribute("href", "/en/knowledge/documents/refund-policy")
      await expect(
        page.getByRole("link", { name: "Open Store credit terms" })
      ).toHaveAttribute("target", "_blank")
      await check(page, "the evidence under a reply")
      // Removing a source asks Eve to check the answer again without it.
      await page
        .getByRole("button", {
          name: "Remove Store credit terms from the evidence",
        })
        .click()
      await expect(
        page.getByText(
          "Leave out source 2, Store credit terms, and check your answer again."
        )
      ).toBeVisible()
      await expect(
        page.getByText(
          "You asked: Leave out source 2, Store credit terms, and check your answer again."
        )
      ).toBeVisible()
      // An earlier reply's sources are read only.
      await expect(
        page.getByRole("button", {
          name: "Remove Refund policy from the evidence",
        })
      ).toHaveCount(0)
      // An app to connect (B7): what Eve will and will not do with it, Skip goes on without it.
      await send(page, "OFFER notion")
      const offer = page.getByRole("heading", { name: "Connect Notion" })
      await expect(offer).toBeVisible()
      await expect(page.getByText(en.Chat.connect.can.notion[0]!)).toBeVisible()
      await expect(
        page.getByText(en.Chat.connect.cannot.notion[0]!)
      ).toBeVisible()
      await check(page, "an app to connect in the chat")
      await page.getByRole("button", { name: B7.skip }).click()
      await expect(
        page.getByText("You asked: Go on without Notion.")
      ).toBeVisible()
      // Connect opens the app's own sign-in in a tab of its own; with no app set up, Integrations says so there.
      await send(page, "OFFER github")
      const [signIn] = await Promise.all([
        context.waitForEvent("page"),
        page.getByRole("button", { name: "Connect GitHub" }).click(),
      ])
      await signIn.waitForURL(/\/settings\/integrations\?failed=github/)
      await signIn.close()
      // The card waits for the sign-in, without Skip.
      await expect(page.getByRole("button", { name: B7.skip })).toHaveCount(0)
    })

    test("where Eve works in a chat, picked before the first message and kept with the chat (B1)", async ({
      page,
    }) => {
      await signUp(page)
      // Without the browser module there is nothing to pick.
      await page.goto("/en/chat")
      await expect(
        page.getByRole("textbox", { name: en.Chat.composer.label })
      ).toBeVisible()
      await expect(
        page.getByRole("combobox", { name: B1.device.label })
      ).toHaveCount(0)
      await page.goto("/en/admin/capabilities")
      const browser = page.getByRole("switch", {
        name: H2.modules.browser.name,
      })
      await browser.click()
      await expect(browser).toBeChecked()
      await page.waitForLoadState("networkidle")
      // A new chat starts on Auto; Desktop shows, not available yet.
      await page.goto("/en/chat")
      const picker = page.getByRole("combobox", { name: B1.device.label })
      await expect(picker).toHaveText(B1.device.auto)
      await picker.click()
      await expect(
        page.getByRole("option", { name: B1.device.desktopSoon })
      ).toHaveAttribute("aria-disabled", "true")
      await check(page, "the device picker open")
      await page.getByRole("option", { name: B1.device.browser }).click()
      await expect(picker).toHaveText(B1.device.browser)
      // The first message fixes it for the chat.
      await send(page, "Hello")
      await page.waitForURL(/\/en\/chat\/.+/)
      const fixed = page.getByRole("combobox", { name: B1.device.fixedLabel })
      await expect(fixed).toHaveText(B1.device.browser)
      await expect(fixed).toBeDisabled()
      await check(page, "the device kept by the chat")
      // Opened again, the chat shows what it chose, still fixed.
      await page.waitForLoadState("networkidle")
      await page.reload()
      await expect(
        page.getByRole("combobox", { name: B1.device.fixedLabel })
      ).toHaveText(B1.device.browser)
      await expect(
        page.getByRole("combobox", { name: B1.device.fixedLabel })
      ).toBeDisabled()
    })

    test("the chat's usage limit and a message that steers a reply (B2)", async ({
      page,
    }) => {
      await signUp(page)
      await page.goto("/en/chat")
      const conversation = page.getByLabel(en.Chat.conversation)
      // A reply that read four million new tokens: the next model call pauses and asks (eve's budget prompt).
      await send(page, "SPEND")
      await expect(
        conversation.getByText("That took a lot of reading.")
      ).toBeVisible()
      await send(page, "Sort them by topic")
      await expect(page.getByRole("heading", { name: B2.title })).toBeVisible()
      await expect(page.getByText(B2.notReported)).toBeVisible()
      await check(page, "the usage limit in the chat")
      await page.getByRole("button", { name: B2.continue }).click()
      await expect(
        page.getByRole("heading", { name: B2.continuedTitle })
      ).toBeVisible()
      await expect(
        conversation.getByText("You asked: Sort them by topic")
      ).toBeVisible()
      // Stop: the turn ends with no reply, and the card says so.
      await send(page, "SPEND")
      await expect(
        conversation.getByText("That took a lot of reading.").nth(1)
      ).toBeVisible()
      await send(page, "And by month")
      await page.getByRole("button", { name: B2.stop }).click()
      await expect(
        page.getByRole("heading", { name: B2.stoppedTitle })
      ).toBeVisible()
      await expect(
        conversation.getByText("You asked: And by month")
      ).toBeHidden()

      // Steering: while a turn waits, words in the field turn Stop into Send, and the message joins the turn.
      await page.goto("/en/chat")
      await send(page, "SEND Launch update")
      await expect(
        page.getByRole("heading", { name: "Approval needed" })
      ).toBeVisible()
      const field = page.getByRole("textbox", { name: en.Chat.composer.label })
      await expect(
        page.getByRole("button", { name: en.Chat.composer.stop })
      ).toBeVisible()
      await expect(field).toHaveAttribute(
        "placeholder",
        en.Chat.composer.steerPlaceholder
      )
      await field.fill("Make it shorter")
      await expect(
        page.getByRole("button", { name: en.Chat.composer.stop })
      ).toBeHidden()
      await check(page, "steering a reply")
      await field.press("Enter")
      await expect(
        conversation.getByText("You asked: Make it shorter")
      ).toBeVisible()
    })

    test("the chat's activity panel (B2)", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/chat")
      const activity = B2.activity
      // A new chat has nothing to show: no Activity until the first message.
      await expect(
        page.getByRole("button", { name: activity.title })
      ).toBeHidden()
      await send(page, "Hello")
      await expect(page.getByText("You asked: Hello")).toBeVisible()
      await page.getByRole("button", { name: activity.title }).click()
      const sheet = page.getByRole("dialog", { name: activity.title })
      await expect(sheet.getByText(activity.noSubtasks)).toBeVisible()
      await expect(sheet.getByText(activity.noSteps)).toBeVisible()
      await check(page, "the activity panel, nothing done yet")
      await page.keyboard.press("Escape")
      // A tool that worked and one that failed: two steps, the failed one says so.
      await send(page, "SHOW chart")
      await expect(page.getByText("Here it is.")).toBeVisible()
      await send(page, "CHECK linen sets")
      await expect(
        page.getByText("· The stock service did not answer")
      ).toBeVisible()
      await page.getByRole("button", { name: activity.title }).click()
      await expect(
        sheet.getByRole("heading", { name: "2 steps" })
      ).toBeVisible()
      await expect(
        sheet.getByText(activity.state.failed, { exact: true })
      ).toBeVisible()
      await expect(sheet.getByText(B2.notReported)).toBeVisible()
      await check(page, "the activity panel with two steps")
    })

    test("Eve's browser from the chat, its screen and the handoff", async ({
      page,
    }) => {
      await signUp(page)
      // The browser is a module, off until the workspace turns it on (H2).
      await page.goto("/en/admin/capabilities")
      await page.getByRole("switch", { name: H2.modules.browser.name }).click()
      await expect(
        page.getByRole("switch", { name: H2.modules.browser.name })
      ).toBeChecked()
      // Eve opens the page once the person approves (D1); here on the local Chromium, at the app's own home page.
      await page.goto("/en/chat")
      await send(page, `BROWSE ${baseURL}/en`)
      await expect(
        page.getByRole("heading", { name: "Approval needed" })
      ).toBeVisible()
      await page.getByRole("button", { name: /^Approve/ }).click()
      await expect(
        page.getByText("I opened the page and I'm working on it.")
      ).toBeVisible()
      await expect(page.getByText(en.Chat.browser.taskTitle)).toBeVisible()
      const chat = page.url()
      await send(page, "SHOT")
      await expect(
        page.getByText("Here is the screen as it is now.")
      ).toBeVisible()
      // A sign-in waiting for the person (G7): the card links to its approval page.
      await send(page, "SIGNIN")
      await expect(
        page.getByText(
          en.Chat.browser.signInTitle.replace(
            "{site}",
            "portal.supplier.example"
          )
        )
      ).toBeVisible()
      await expect(
        page.getByRole("link", { name: en.Chat.browser.review, exact: true })
      ).toHaveAttribute("href", /\/en\/approve\/x{43}$/)
      // A step only the person can do: the card links to the handoff (D2), until the link expires.
      await send(page, "HANDOFF")
      await expect(page.getByText(en.Chat.browser.handoffTitle)).toBeVisible()
      await expect(
        page.getByText(
          "Sign in to the supplier's portal with your own account."
        )
      ).toBeVisible()
      await check(page, "Eve's browser in the chat")
      // D1: the steps Eve took and the screenshots its browser kept, as pictures.
      await page
        .getByRole("link", { name: en.Chat.browser.watch, exact: true })
        .click()
      await expect(page).toHaveURL(/\/browser\/[\w-]+$/)
      await expect(
        page.getByText(/^Opened http:\/\/localhost/).first()
      ).toBeVisible()
      await expect(badge(page, D1.status.waiting)).toBeVisible()
      const picture = page
        .locator('img[src^="/api/browser/shots/"]')
        .filter({ visible: true })
        .first()
      await expect(picture).toBeVisible()
      await expect
        .poll(() =>
          picture.evaluate((img: HTMLImageElement) => img.naturalWidth)
        )
        .toBeGreaterThan(0)
      await check(page, "Eve's browser session")
      // D2: the last screenshot until the live view of a hosted browser, then hand back and Eve hears it in the chat.
      await page.goto(chat)
      await page
        .getByRole("link", { name: en.Chat.browser.takeOver, exact: true })
        .click()
      await expect(page).toHaveURL(/\/handoff\/[\w-]+$/)
      await expect(
        page
          .locator('img[src^="/api/browser/shots/"]')
          .filter({ visible: true })
      ).toBeVisible()
      await check(page, "a handoff from the chat")
      await page.getByRole("button", { name: D2.takeOver }).click()
      await page.getByRole("button", { name: D2.handBack }).click()
      await expect(page.getByText(D2.handedBackTitle)).toBeVisible()
      await page.goto(chat)
      await expect(page.getByText(`You asked: ${D2.handBackSay}`)).toBeVisible()
    })

    test("the chat's stream inspector, connections and setup blocker", async ({
      page,
      browser,
    }) => {
      await signUp(page)
      // The connections menu (B10): nothing connected yet, so its one step is the Integrations page.
      await page.goto("/en/chat")
      await page.getByRole("button", { name: B10.trigger }).click()
      const menu = page.getByRole("dialog")
      await expect(menu.getByText(B10.emptyTitle)).toBeVisible()
      await check(page, "the chat's connections menu, nothing connected")
      await page.keyboard.press("Escape")
      // The stream inspector (B16): the owner opens it under a reply.
      await send(page, "Hello")
      await expect(page.getByText("You asked: Hello")).toBeVisible()
      await page.getByRole("button", { name: en.Chat.message.inspect }).click()
      await expect(page.getByRole("heading", { name: B16.title })).toBeVisible()
      await expect(page.getByText(B16.finished, { exact: true })).toBeVisible()
      await expect(page.getByText(/ finish +completed/)).toBeVisible()
      await check(page, "the chat's stream inspector")
      // A failing tool shows as a failed line in the log.
      await send(page, "CHECK linen sets")
      await expect(
        page.getByText("· The stock service did not answer")
      ).toBeVisible()
      await page
        .getByRole("button", { name: en.Chat.message.inspect })
        .last()
        .click()
      await expect(
        page.getByText(/result +check_stock failed/).last()
      ).toBeVisible()
      // No AI provider can answer (B11, the board's case): the agent's check found none, and the new chat says so
      // before any message, with the way to the Model providers page.
      const chatAddress = page.url()
      await page.goto(chatAddress)
      await send(page, "PROVIDERS none")
      await expect(page.getByText('Done: {"provider":"none"}')).toBeVisible()
      await page.goto("/en/chat")
      await expect(page.getByRole("main").getByText(B11.title)).toBeVisible()
      const field = page.getByRole("textbox", { name: en.Chat.composer.label })
      await expect(field).toBeDisabled()
      await expect(field).toHaveAttribute("placeholder", B11.placeholder)
      await expect(
        page.getByRole("link", { name: B11.openSetup })
      ).toHaveAttribute("href", "/en/admin/providers")
      await check(page, "the chat's provider blocker")
      await page.goto(chatAddress)
      await send(page, "PROVIDERS gateway")
      await expect(page.getByText('Done: {"provider":"gateway"}')).toBeVisible()
      // The agent does not answer its health check (B11): the new chat says so and the field is off.
      await page.route("**/eve/v1/health", (route) =>
        route.fulfill({ status: 503, body: "down" })
      )
      await page.goto("/en/chat")
      await expect(page.getByRole("main").getByText(B11.title)).toBeVisible()
      await expect(
        page.getByRole("textbox", { name: en.Chat.composer.label })
      ).toBeDisabled()
      await expect(
        page.getByRole("link", { name: B11.checkSetup })
      ).toHaveAttribute("href", "/en/admin/setup")
      await check(page, "the chat's setup blocker")
      // A member: no inspector under their replies, and the blocker names who can fix it.
      const email = newEmail()
      const sent = await page.request.post(
        "/api/auth/organization/invite-member",
        { data: { email, role: "member" } }
      )
      const invitation = (await sent.json()) as {
        id: string
        organizationId: string
      }
      const memberContext = await browser.newContext()
      const member = await memberContext.newPage()
      await signUp(member, { workspace: null, email })
      for (const [path, data] of [
        ["accept-invitation", { invitationId: invitation.id }],
        ["set-active", { organizationId: invitation.organizationId }],
      ] as const) {
        const response = await member.request.post(
          `/api/auth/organization/${path}`,
          { data }
        )
        expect(response.ok(), path).toBe(true)
      }
      await member.goto("/en/chat")
      await send(member, "Hello")
      await expect(member.getByText("You asked: Hello")).toBeVisible()
      await expect(
        member.getByRole("button", { name: en.Chat.message.copy })
      ).toBeVisible()
      await expect(
        member.getByRole("button", { name: en.Chat.message.inspect })
      ).toHaveCount(0)
      await member.route("**/eve/v1/health", (route) =>
        route.fulfill({ status: 503, body: "down" })
      )
      await member.goto("/en/chat")
      await expect(
        member.getByText(/Maya Rossi can check the setup/)
      ).toBeVisible()
      await expect(
        member.getByRole("link", { name: B11.checkSetup })
      ).toHaveCount(0)
      await memberContext.close()
    })

    test("the chat's result cards", async ({ page }) => {
      await signUp(page)
      // A chart drawn from what Eve wrote (B9).
      await page.goto("/en/chat")
      await send(page, "SHOW chart")
      await expect(
        page.getByRole("heading", { name: "Sales this week" })
      ).toBeVisible()
      await expect(page.getByRole("group", { name: B9.chart })).toBeVisible()
      await expect(page.getByRole("table", { name: B9.top })).toBeVisible()
      await check(page, "a chart in the chat")
      // A card Eve could not draw: the answer stands, with a note.
      await page.goto("/en/chat")
      await send(page, "SHOW broken")
      await expect(page.getByText(B9.errorDescription)).toBeVisible()
      // The result cards of B15, each with the Tasks page where it lives.
      await page.goto("/en/chat")
      await send(page, "SHOW tasks")
      await expect(
        page.getByRole("heading", { name: "This week's tasks" })
      ).toBeVisible()
      await expect(
        page.getByRole("link", { name: B15.openTasks })
      ).toHaveAttribute("href", "/en/tasks")
      await check(page, "a task list in the chat")
      await page.goto("/en/chat")
      await send(page, "SHOW task")
      await expect(
        page.getByRole("heading", { name: "Weekly sales digest" })
      ).toBeVisible()
      await expect(page.getByRole("button", { name: B15.stop })).toHaveCount(0)
      await check(page, "a running task in the chat")
      await page.goto("/en/chat")
      await send(page, "SHOW stats")
      await expect(
        page.getByRole("heading", { name: "Shop this month" })
      ).toBeVisible()
      await check(page, "figures in the chat")
      await page.goto("/en/chat")
      await send(page, "SHOW analysis")
      await expect(
        page.getByRole("heading", { name: "Customer email" })
      ).toBeVisible()
      await check(page, "a text analysis in the chat")
    })

    test("all conversations, a shared copy and a session link", async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"])
      await signUp(page)
      await page.goto("/en/chat/history")
      await expect(
        page.getByRole("heading", { name: B17.emptyTitle })
      ).toBeVisible()
      await check(page, "all conversations, empty")
      // A chat is recorded as it starts, and its Share menu shares a read-only copy and copies its link.
      await page.goto("/en/chat")
      await send(page, "Plan the spring launch")
      await expect(
        page.getByText("You asked: Plan the spring launch")
      ).toBeVisible()
      await expect(page).toHaveURL(/\/en\/chat\/[^/]+$/)
      const conversation = page.url()
      const share = page.getByRole("button", { name: en.Chat.shareMenu.label })
      await share.click()
      await page
        .getByRole("menuitem", { name: en.Chat.shareMenu.shareCopy })
        .click()
      await expect(
        page.getByText(en.Chat.shareMenu.copied).filter({ visible: true })
      ).toBeVisible()
      const link = await page.evaluate(() => navigator.clipboard.readText())
      expect(link).toMatch(/\/en\/share\/[A-Za-z0-9_-]{32}$/)
      // The history lists it, and its search narrows the rows.
      await page.goto("/en/chat/history")
      await expect(
        page
          // On a phone the whole row is the link (a row of the list, as the kit's rows are).
          .locator("a")
          .filter({ hasText: "Plan the spring launch", visible: true })
      ).toBeVisible()
      await check(page, "all conversations")
      await page
        .getByRole("searchbox", { name: B17.search })
        .filter({ visible: true })
        .fill("nothing like it")
      await expect(
        page.getByText(B17.noMatch).filter({ visible: true })
      ).toBeVisible()
      // The copy reads as it was shared, and goes once sharing stops.
      await page.goto(link)
      await expect(
        page.getByText("You asked: Plan the spring launch")
      ).toBeVisible()
      await expect(page.getByText(B14.badge)).toBeVisible()
      await check(page, "a shared copy")
      await page.goto(conversation)
      await expect(
        page.getByText("You asked: Plan the spring launch")
      ).toBeVisible()
      await share.click()
      await page.getByRole("menuitem", { name: en.Chat.shareMenu.stop }).click()
      await expect(
        page.getByText(en.Chat.shareMenu.stopped).filter({ visible: true })
      ).toBeVisible()
      await page.goto(link)
      await expect(
        page.getByRole("heading", { name: B14.removedTitle })
      ).toBeVisible()
      await check(page, "a copy no longer shared")
      // A session link that leads nowhere says so.
      await page.goto("/en/s/no-such-session")
      await expect(
        page.getByRole("heading", { name: B4.expiredTitle })
      ).toBeVisible()
      await check(page, "a session link that leads nowhere")
    })

    test("the customer chat (I9)", async ({ page }) => {
      await signUp(page)
      // Off until the workspace turns Customer support on: the page says the chat is not available.
      await page.goto("/en/admin/capabilities")
      const supportModule = page.getByRole("switch", {
        name: H2.modules.support.name,
      })
      await supportModule.click()
      await expect(supportModule).toBeChecked()
      // K3 says where the chat is.
      await page.goto("/en/admin/support")
      const address = page
        .getByText(/\/help\/w-/)
        .filter({ visible: true })
        .first()
      await expect(address).toBeVisible()
      const path = /\/help\/[\w-]+/.exec((await address.textContent()) ?? "")
      expect(path).not.toBeNull()
      await page.goto(`/en${path![0]}`)
      await expect(
        page.getByRole("heading", { name: I9.channel })
      ).toBeVisible()
      await check(page, "the customer chat, before it starts")
      // Nothing written: the first field says what is missing.
      await page.getByRole("button", { name: I9.start }).click()
      await expect(page.getByText(I9.nameRequired)).toBeVisible()
      await check(page, "the customer chat with a missing field")
      await page.getByLabel(I9.name).fill("Lena Park")
      await page.getByLabel(I9.email).fill(newEmail())
      await page.getByLabel(I9.message).fill("Where is my order?")
      await page.getByRole("button", { name: I9.start }).click()
      // The business answers (the mock model says back what it read), as its assistant.
      await expect(page.getByText("Where is my order?").first()).toBeVisible()
      await expect(
        page.getByText("You asked: Where is my order?", { exact: false })
      ).toBeVisible({ timeout: 30_000 })
      await check(page, "the customer chat with an answer")
      // The conversation stays with this browser: a reload opens it again, and the next message goes in.
      await page.reload()
      const composer = page.getByRole("textbox", { name: I9.composer })
      await composer.fill("Thanks")
      await composer.press("Enter")
      await expect(
        page.getByText("You asked: Thanks", { exact: false })
      ).toBeVisible({
        timeout: 30_000,
      })
      // T27: before Eve reads an order the customer confirms their email, with a code sent to it.
      await composer.fill("ORDER 4471")
      await composer.press("Enter")
      await expect(
        page.getByText(I9.emailCheck.title, { exact: true })
      ).toBeVisible({ timeout: 30_000 })
      await check(page, "the customer chat asking to confirm the email")
      await page.getByRole("button", { name: I9.emailCheck.send }).click()
      await expect(
        page.getByRole("textbox", { name: I9.emailCheck.code })
      ).toBeVisible()
      await check(page, "the customer chat with the code sent")
      // A wrong code says so under the field.
      await page
        .getByRole("textbox", { name: I9.emailCheck.code })
        .fill("000000")
      await page.getByRole("button", { name: I9.emailCheck.confirm }).click()
      await expect(page.getByText(I9.emailCheck.wrong)).toBeVisible()
      await check(page, "the customer chat with a wrong code")
      // An address no workspace has is the page that does not exist.
      await page.goto("/en/help/no-such-workspace")
      await expect(page.getByRole("heading", { name: I9.channel })).toHaveCount(
        0
      )
    })

    test("the support pages", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/support")
      // Customer support is off for a new workspace: the console says so, and the owner is sent to Capabilities.
      await expect(
        page.getByText(K1.off.title).filter({ visible: true })
      ).toBeVisible()
      await expect(
        page.getByText(K1.off.manager).filter({ visible: true })
      ).toBeVisible()
      await check(page, "support with the module off")
      await page.getByRole("button", { name: K1.off.open }).click()
      await expect(page).toHaveURL(/\/admin\/capabilities/)
      const supportModule = page.getByRole("switch", {
        name: H2.modules.support.name,
      })
      await supportModule.click()
      await expect(supportModule).toBeChecked()
      // On, with nobody handed over yet: the empty queue, and the resolved ones.
      await page.goto("/en/support")
      await expect(
        page.getByText(K1.emptyTitle).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the empty support queue")
      await page.getByRole("button", { name: K1.seeResolved }).click()
      await expect(
        page.getByText(K1.resolvedEmptyTitle).filter({ visible: true })
      ).toBeVisible()
      await expect(page).toHaveURL(/view=resolved/)
      // Orders: the search goes in the address, and nothing matches a stranger.
      await page.goto("/en/support/orders")
      await expect(
        page.getByRole("heading", { name: K2.emptyTitle })
      ).toBeVisible()
      // While the page settles a second copy of the search can be in the tree for a moment: use the one on screen.
      const search = page
        .getByRole("searchbox", { name: K2.search })
        .filter({ visible: true })
        .first()
      await search.fill("nobody@example.com")
      await search.press("Enter")
      await expect(
        page.getByRole("heading", { name: K2.noMatchTitle })
      ).toBeVisible()
      await check(page, "orders with no match")
      // Settings: a wrong inbox is refused, a right one is saved and its test passes.
      await page.goto("/en/admin/support")
      await expect(page.getByRole("heading", { name: K3.title })).toBeVisible()
      await check(page, "the support settings")
      await page.getByRole("combobox", { name: K3.system }).click()
      await page.getByRole("option", { name: K3.systemEmail }).click()
      const inbox = page.getByRole("textbox", { name: K3.targetEmail })
      await inbox.fill("not an address")
      await page.getByRole("button", { name: K3.save }).click()
      await expect(
        page.getByText(K3.errors.ticketTarget).filter({ visible: true })
      ).toBeVisible()
      await inbox.fill("help@shop.example")
      await page.getByRole("button", { name: K3.save }).click()
      await expect(
        page.getByText(K3.savedTitle, { exact: true }).filter({ visible: true })
      ).toBeVisible()
      await page
        .getByRole("button", { name: `${K3.testNow}: ${K3.test}` })
        .click()
      await expect(
        page.getByText(/^Working · tested at/).filter({ visible: true })
      ).toBeVisible()
      await page.reload()
      await expect(
        page.getByRole("textbox", { name: K3.targetEmail })
      ).toHaveValue("help@shop.example")
      await expect(
        page.getByText(/^Working · tested at/).filter({ visible: true })
      ).toBeVisible()
      // Help articles (C-14): a folder of the knowledge base everyone in the workspace opens.
      await page.goto("/en/knowledge")
      await page.getByRole("button", { name: N1.upload }).click()
      const upload = page.getByRole("dialog")
      await upload.getByRole("tab", { name: N2.text }).click()
      await upload.getByLabel(N2.textTitle).fill("Returns")
      await upload
        .getByLabel(N2.textBody, { exact: true })
        .fill("Returns are free within 30 days of delivery.")
      await upload.getByRole("button", { name: N2.addText }).click()
      await expect(upload).toBeHidden()
      await page
        .getByRole("button", { name: N1.newFolder })
        .filter({ visible: true })
        .first()
        .click()
      const folder = page.getByRole("dialog")
      await folder.getByLabel(N1.folderName).fill("Help centre")
      await folder.getByRole("button", { name: N1.create }).click()
      await expect(folder).toBeHidden()
      await page.goto("/en/admin/support")
      const help = page.getByRole("combobox", { name: K3.help })
      await expect(help).toContainText(K3.helpNone)
      await help.click()
      await page.getByRole("option", { name: "Help centre" }).click()
      await page.getByRole("button", { name: K3.save }).click()
      await expect(
        page.getByText(K3.savedTitle, { exact: true }).filter({ visible: true })
      ).toBeVisible()
      await page.reload()
      await expect(page.getByRole("combobox", { name: K3.help })).toContainText(
        "Help centre"
      )
      await check(page, "the support settings with help articles")
    })

    test("the capabilities page and the audit trail", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/admin/capabilities")
      await expect(page.getByRole("heading", { name: H2.title })).toBeVisible()
      await check(page, "the capabilities page")
      const voice = page.getByRole("switch", { name: H2.modules.voice.name })
      await expect(voice).not.toBeChecked()
      await voice.click()
      await expect(voice).toBeChecked()
      const turnedOn = H5.events.moduleOn.replace(
        "{module}",
        H2.modules.voice.name
      )
      // The trail has it, and Undo puts it back.
      await page.goto("/en/admin/audit")
      await expect(page.getByRole("heading", { name: H5.title })).toBeVisible()
      await expect(
        page.getByText(turnedOn).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the audit trail")
      await page
        .getByRole("button", {
          name: H5.undoName.replace("{change}", turnedOn),
        })
        .filter({ visible: true })
        .click()
      await expect(page.getByText(H5.undoneTitle)).toBeVisible()
      await check(page, "the audit trail after an undo")
      await page.getByRole("radio", { name: H5.agent }).click()
      await expect(
        page.getByRole("heading", { name: H5.nomatchTitle })
      ).toBeVisible()
      await check(page, "the audit trail with nothing matching")
      await page.goto("/en/admin/capabilities")
      await expect(
        page.getByRole("switch", { name: H2.modules.voice.name })
      ).not.toBeChecked()
    })

    test("the tasks page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/tasks")
      await expect(
        page.getByRole("heading", { name: E1.emptyTitle })
      ).toBeVisible()
      await check(page, "the tasks page, empty")
      const title = "Call the printer about the proofs"
      await page.getByRole("textbox", { name: E1.newTask }).fill(title)
      await page.getByRole("button", { name: E1.add }).click()
      const row = page
        .getByText(title, { exact: true })
        .filter({ visible: true })
      await expect(row).toBeVisible()
      await check(page, "the tasks page")
      const menu = () =>
        page
          .getByRole("button", {
            name: E1.actionsFor.replace("{title}", title),
          })
          .filter({ visible: true })
          .click()
      // A day already past: the task is overdue.
      await menu()
      await page.getByRole("menuitem", { name: E1.edit }).click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(E1.due).fill("2020-01-15")
      await check(page, "the edit dialog")
      await dialog.getByRole("button", { name: E1.save }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText(E1.state.overdue).filter({ visible: true })
      ).toBeVisible()
      // Done: it leaves the open tasks and shows under Done.
      await menu()
      await page.getByRole("menuitem", { name: E1.markDone }).click()
      await expect(
        page.getByRole("heading", { name: E1.noneOpen })
      ).toBeVisible()
      await check(page, "the tasks page, nothing open")
      await page.getByRole("radio", { name: E1.done }).click()
      await expect(page).toHaveURL(/filter=done/)
      await expect(row).toBeVisible()
      await menu()
      await page.getByRole("menuitem", { name: E1.delete }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: E1.delete })
        .click()
      await expect(
        page.getByRole("heading", { name: E1.emptyTitle })
      ).toBeVisible()
    })

    test("the service status page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/backend")
      await expect(
        page.getByRole("heading", { name: E12.title, exact: true })
      ).toBeVisible()
      // The page checks the service as it opens: the agent of the tests is ready.
      await expect(badge(page, E12.health.healthy)).toBeVisible()
      await expect(page.getByRole("main").getByText(E12.noResult)).toBeVisible()
      await check(page, "the service status page")
      const numbers = page.getByRole("textbox", { name: E12.values })
      await numbers.fill("12, 18, nine")
      await page.getByRole("button", { name: E12.compute }).click()
      await expect(page.getByText(E12.errors.numbers)).toBeVisible()
      await numbers.fill("12, 18, 9, 31")
      await page.getByRole("button", { name: E12.compute }).click()
      const result = page.getByRole("group", { name: E12.result })
      await expect(result.getByText("17.5", { exact: true })).toBeVisible()
      await expect(result.getByText("8.44", { exact: true })).toBeVisible()
      await check(page, "the service status page with a result")
      // The try was a call the API answered.
      await page.reload()
      await expect(
        page.getByRole("group", { name: E12.figures }).getByText("1", {
          exact: true,
        })
      ).toBeVisible()
    })

    test("the files page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/files")
      await expect(
        page.getByRole("heading", { name: E3.emptyTitle })
      ).toBeVisible()
      await check(page, "the files page, empty")
      // A person uploads into the drive; a file too big is refused in words.
      const chooser = page.waitForEvent("filechooser")
      await page.getByRole("button", { name: E3.upload }).first().click()
      await (
        await chooser
      ).setFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("Launch notes"),
      })
      const notes = page
        .getByText("notes.txt", { exact: true })
        .filter({ visible: true })
      await expect(notes).toBeVisible()
      await expect(badge(page, E3.state.saved)).toBeVisible()
      const tooBig = page.waitForEvent("filechooser")
      await page.getByRole("button", { name: E3.upload }).click()
      await (
        await tooBig
      ).setFiles({
        name: "huge.bin",
        mimeType: "application/octet-stream",
        buffer: Buffer.alloc(5 * 1024 * 1024),
      })
      await expect(page.getByText(E3.errors.size)).toBeVisible()
      // Eve changes a file and writes a new one in its copy (the test agent's FILES): they wait until saved.
      await page.goto("/en/chat")
      await send(page, "FILES edit")
      await expect(page.getByText(/Done: /)).toBeVisible()
      await page.goto("/en/files")
      await expect(badge(page, E3.state.changed)).toBeVisible()
      await expect(badge(page, E3.state.new)).toBeVisible()
      await expect(page.getByText("2 changes", { exact: true })).toBeVisible()
      await check(page, "the files page with changes")
      // Another save holds the drive: the page tries three times, then says the changes are safe.
      await page.goto("/en/chat")
      await send(page, "FILES hold")
      await expect(page.getByText(/Done: /)).toBeVisible()
      await page.goto("/en/files")
      await page.getByRole("button", { name: E3.save }).click()
      await expect(page.getByText(E3.busyTitle)).toBeVisible()
      await check(page, "the files page, drive busy")
      await expect(page.getByText(E3.failedTitle)).toBeVisible({
        timeout: 20_000,
      })
      await check(page, "the files page, not saved")
      await page.goto("/en/chat")
      await send(page, "FILES release")
      await expect(page.getByText(/Done: /)).toBeVisible()
      await page.goto("/en/files")
      await page.getByRole("button", { name: E3.save }).click()
      await expect(page.getByText(E3.allSaved)).toBeVisible()
      await expect(badge(page, E3.state.saved)).toHaveCount(2)
    })

    test("the runs page and a run", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/runs")
      await expect(
        page.getByRole("heading", { name: E13.emptyTitle })
      ).toBeVisible()
      await check(page, "the runs page, empty")
      await page.goto("/en/runs/not-a-run")
      await expect(
        page.getByRole("heading", { name: en.System.notFound.title })
      ).toBeVisible()
      // Eve records its browser runs (here the test agent's RUNS); the page reads them.
      await page.goto("/en/chat")
      await send(page, "RUNS")
      await expect(page.getByText(/Done: /)).toBeVisible()
      await page.goto("/en/runs")
      const waiting = "Book the meeting room for Thursday's review"
      await expect(
        page.getByText(waiting, { exact: true }).filter({ visible: true })
      ).toBeVisible()
      await expect(page.getByText(E13.stat.runs).first()).toBeVisible()
      await check(page, "the runs page")
      await page.getByRole("radio", { name: E13.failed }).click()
      await expect(page).toHaveURL(/filter=failed/)
      await expect(
        page
          .getByText("Check the delivery date of order 4471", { exact: true })
          .filter({ visible: true })
      ).toBeVisible()
      await expect(
        page.getByText(waiting, { exact: true }).filter({ visible: true })
      ).toHaveCount(0)
      await page.getByRole("radio", { name: E13.all }).click()
      await page
        .getByText(waiting, { exact: true })
        .filter({ visible: true })
        .click()
      await expect(page).toHaveURL(/\/runs\/[\w-]+$/)
      await expect(
        page.getByRole("heading", { name: waiting, level: 1 })
      ).toBeVisible()
      await expect(
        page.getByText(E13.signInTitle.replace("{site}", "rooms.example"))
      ).toBeVisible()
      // Asked in no browser session of the web: nothing to hand over, so no sign-in button.
      await expect(page.getByRole("button", { name: E13.signIn })).toHaveCount(
        0
      )
      await check(page, "a run waiting for a sign-in")
      await page.getByRole("button", { name: E13.stop }).click()
      await expect(page.getByText(E13.stoppedEvent)).toBeVisible()
      await expect(page.getByRole("button", { name: E13.stop })).toHaveCount(0)
      await check(page, "a stopped run")
    })

    test("the factory, its board and a run", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/factory")
      await expect(
        page.getByRole("heading", { name: E15.emptyTitle })
      ).toBeVisible()
      await check(page, "the factory, empty")
      const repo = page.getByRole("textbox", { name: E15.repoField })
      await repo.fill("acme")
      await page.getByRole("button", { name: E15.onboard }).click()
      await expect(page.getByText(E15.errors.repo)).toBeVisible()
      await page.goto("/en/factory/not-a-run")
      await expect(
        page.getByRole("heading", { name: en.System.notFound.title })
      ).toBeVisible()
      // Eve's factory records its work (here the test agent's FACTORY); the pages read it.
      await page.goto("/en/chat")
      await send(page, "FACTORY")
      const done = page.getByText(/Done: /)
      await expect(done).toBeVisible()
      const runs = JSON.parse(
        ((await done.textContent()) ?? "").replace(/^.*?Done: /, "")
      ) as { asking: string; failed: string }

      await page.goto("/en/factory")
      await expect(
        page.getByText("acme/mobile", { exact: true }).filter({ visible: true })
      ).toBeVisible()
      await expect(badge(page, E15.repoState.failed)).toBeVisible()
      await expect(
        page.getByText(E15.counts.merged.replace("{count}", "2"))
      ).toBeVisible()
      await check(page, "the factory")
      await page
        .getByRole("textbox", { name: E15.repoField })
        .fill("https://github.com/acme/billing")
      await page.getByRole("button", { name: E15.onboard }).click()
      await expect(
        page.getByText(E15.onboardingTitle.replace("{repo}", "acme/billing"))
      ).toBeVisible()
      await check(page, "the factory, onboarding a repo")

      await page.getByRole("button", { name: E15.openBoard }).click()
      await expect(page).toHaveURL(/\/board$/)
      const refund = "Refund policy question from a customer who paid twice"
      // A thread is a row of the list, and on a computer the open one is beside it too.
      const row = (title: string) =>
        page
          .getByRole("main")
          .locator("button", { hasText: title })
          .filter({ visible: true })
      await expect(row(refund)).toBeVisible()
      await check(page, "the board")
      await page.getByRole("radio", { name: E16.source.slack }).click()
      await expect(page).toHaveURL(/source=slack/)
      await expect(row("#471 Prices round wrong on checkout")).toHaveCount(0)
      await row(refund).click()
      await expect(page).toHaveURL(/thread=/)
      const main = page.getByRole("main")
      await expect(
        main.getByText(
          "A customer paid twice for the annual plan. Can we refund one?"
        )
      ).toBeVisible()
      await page.getByRole("button", { name: E16.send }).click()
      await expect(page.getByText(E16.errors.reply)).toBeVisible()
      await page
        .getByRole("textbox", { name: E16.reply })
        .fill("We refund the second payment today.")
      await page.getByRole("button", { name: E16.send }).click()
      await expect(
        main.getByText("We refund the second payment today.")
      ).toBeVisible()
      await expect(badge(page, E16.state.answered).first()).toBeVisible()
      await check(page, "a thread of the board")

      await page.goto(`/en/factory/${runs.asking}`)
      await expect(
        page.getByRole("heading", {
          name: "Round prices in cents at checkout",
          level: 1,
        })
      ).toBeVisible()
      await page.getByRole("button", { name: E5.sendAnswer }).click()
      await expect(page.getByText(E5.errors.answer)).toBeVisible()
      await check(page, "a factory run waiting for an answer")
      await page
        .getByRole("textbox", { name: "Should prices below $1.00 be allowed?" })
        .fill("No. The lowest price is $1.00.")
      await page.getByRole("button", { name: E5.sendAnswer }).click()
      await expect(page.getByText(E5.clarification)).toBeVisible()
      await expect(badge(page, E5.run.running).first()).toBeVisible()
      await check(page, "an answered factory run")

      await page.goto(`/en/factory/${runs.failed}`)
      await expect(
        page
          .getByText(E5.failedTitle, { exact: true })
          .filter({ visible: true })
      ).toBeVisible()
      await check(page, "a stopped factory run")
      await page
        .getByRole("button", {
          name: E5.restartStation.replace("{station}", "implementer"),
        })
        .click()
      await expect(page.getByText(E5.failedTitle, { exact: true })).toHaveCount(
        0
      )
      await page.getByRole("button", { name: E5.stop }).click()
      await expect(badge(page, E5.run.failed)).toBeVisible()
      await expect(page.getByRole("button", { name: E5.stop })).toHaveCount(0)
    })

    test("a coding task, an investigation and a draft", async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"])
      await signUp(page)
      for (const path of ["/en/code/x", "/en/investigate/x", "/en/content/x"]) {
        await page.goto(path)
        await expect(
          page.getByRole("heading", { name: en.System.notFound.title })
        ).toBeVisible()
      }
      // Eve records the work it does from a chat (here the test agent's WORK); the pages read it.
      await page.goto("/en/chat")
      await send(page, "WORK")
      const done = page.getByText(/Done: /)
      await expect(done).toBeVisible()
      const ids = JSON.parse(
        ((await done.textContent()) ?? "").replace(/^.*?Done: /, "")
      ) as { code: string; investigation: string; draft: string }

      await page.goto(`/en/code/${ids.code}`)
      await expect(
        page.getByRole("heading", {
          name: "Round prices in cents at checkout",
          level: 1,
        })
      ).toBeVisible()
      await expect(
        page.getByText("src/pricing/round.ts", { exact: true })
      ).toBeVisible()
      await check(page, "a coding task")
      // C-4: it was started from an investigation, and opens it.
      await expect(
        page.getByText("Why were checkout totals off by a few cents?")
      ).toBeVisible()
      await page.getByRole("link", { name: E4.openInvestigation }).click()
      await expect(page).toHaveURL(`/en/investigate/${ids.investigation}`)
      await page.goto(`/en/code/${ids.code}`)
      await page.getByRole("button", { name: E4.markReady }).click()
      await expect(badge(page, E4.prState.open)).toBeVisible()
      await page.getByRole("button", { name: E4.stop }).click()
      await expect(page.getByText(E4.stopped)).toBeVisible()
      await check(page, "a stopped coding task")
      await page.getByRole("button", { name: E4.restart }).click()
      await expect(page.getByRole("button", { name: E4.stop })).toBeVisible()
      await expect(page.getByText(E4.emptyTitle)).toHaveCount(0)

      await page.goto(`/en/investigate/${ids.investigation}`)
      await expect(
        page.getByRole("heading", {
          name: "Why were checkout totals off by a few cents?",
          level: 1,
        })
      ).toBeVisible()
      // C-4: the coding task started from it, with its pull request (marked ready above); Open goes to its page.
      await expect(page.getByText(E6.fixesTitle, { exact: true })).toBeVisible()
      await expect(page.getByText("acme/web · #483 · Open")).toBeVisible()
      await expect(
        page
          .getByRole("main")
          .getByText("One source did not answer", { exact: true })
          .first()
      ).toBeVisible()
      await check(page, "an investigation")
      await page.getByRole("button", { name: E6.share }).click()
      await expect(page.getByRole("button", { name: E6.copied })).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        page.url()
      )
      await page
        .getByRole("link", {
          name: E6.openFix.replace(
            "{title}",
            "Round prices in cents at checkout"
          ),
        })
        .click()
      await expect(page).toHaveURL(`/en/code/${ids.code}`)

      await page.goto(`/en/content/${ids.draft}`)
      await expect(
        page.getByRole("heading", {
          name: "Introducing Acme Studio 2.0",
          level: 1,
        })
      ).toBeVisible()
      await expect(page.getByText("“the best in the industry”")).toBeVisible()
      await check(page, "a draft to revise")
      await page.getByRole("button", { name: E8.revise }).click()
      await expect(page).toHaveURL(/\/chat\?draft=/)
      await expect(page.getByRole("textbox").first()).toHaveValue(
        E8.reviseDraft.replace("{title}", "Introducing Acme Studio 2.0")
      )
    })

    test("the chat's work cards: a query, a publication, a purchase", async ({
      page,
    }) => {
      await signUp(page)
      await page.goto("/en/chat")
      // A query that costs more than usual (E7): its cost first, then the answer.
      await send(page, "QUERY")
      await expect(page.getByText(E7.approvalTitle)).toBeVisible()
      await expect(
        page.getByText("It reads every signup of the last six weeks.")
      ).toBeVisible()
      await check(page, "a query waiting for its cost approval")
      await page.getByRole("button", { name: E7.run }).click()
      await expect(page.getByText("Signups per week")).toBeVisible()
      await expect(
        page.getByText(
          E7.charged
            .replace("{cost}", "$3.90")
            .replace("{rows}", "1.2 billion rows")
        )
      ).toBeVisible()
      await check(page, "a query's answer in the chat")
      // A publication (E9): every item, approved once; one failed, so it stopped.
      await send(page, "PUBLISH")
      await expect(page.getByText("December newsletter")).toBeVisible()
      await check(page, "a publication waiting for approval")
      await page.getByRole("button", { name: E9.approve }).click()
      await expect(
        page.getByText(/The newsletter did not publish/)
      ).toBeVisible()
      await expect(badge(page, E9.status.stopped)).toBeVisible()
      await check(page, "a publication that stopped")
      await page
        .getByRole("button", { name: E9.publishRest.replace("{count}", "1") })
        .click()
      await expect(
        page.getByText(/^You asked: Publish the items that are left/)
      ).toBeVisible()
      // A purchase (E11): the exact total, paid once.
      await send(page, "BUY")
      await expect(
        page.getByText(E11.title.replace("{item}", "Ergonomic chair, graphite"))
      ).toBeVisible()
      await check(page, "a purchase waiting for approval")
      await page
        .getByRole("button", {
          name: E11.approve.replace("{total}", "€412.00"),
        })
        .click()
      await expect(badge(page, E11.status.bought)).toBeVisible()
      await expect(page.getByText(/OG-55821/)).toBeVisible()
      await check(page, "a purchase in the chat")
    })

    test("the watches page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/watches")
      await expect(
        page.getByRole("heading", { name: E10.emptyTitle })
      ).toBeVisible()
      await check(page, "the watches page, empty")
      await page.getByRole("button", { name: E10.create }).click()
      await expect(page.getByText(E10.errors.what)).toBeVisible()
      await page
        .getByRole("textbox", { name: E10.what })
        .fill("Linen duvet set, sage")
      await page.getByRole("textbox", { name: E10.when }).fill("Back in stock")
      await page.getByRole("button", { name: E10.create }).click()
      await expect(
        page
          .getByText("Linen duvet set, sage", { exact: true })
          .filter({ visible: true })
      ).toBeVisible()
      const flight = "https://www.flights.example/ams-lis"
      await page.getByRole("textbox", { name: E10.what }).fill(flight)
      await page
        .getByRole("textbox", { name: E10.when })
        .fill("Price below €120")
      await page.getByRole("button", { name: E10.create }).click()
      await expect(
        page.getByText(flight, { exact: true }).filter({ visible: true })
      ).toBeVisible()
      await expect(page.getByRole("textbox", { name: E10.what })).toHaveValue(
        ""
      )
      await expect(
        page.getByText(E10.notChecked).filter({ visible: true }).first()
      ).toBeVisible()
      await check(page, "the watches page")
      // Eve checks them (here the test agent's WATCHES): the newest sends an alert, the other cannot reach its page.
      await page.goto("/en/chat")
      await send(page, "WATCHES")
      await expect(page.getByText(/Done: /)).toBeVisible()
      await page.goto("/en/watches")
      await expect(
        page.getByText(E10.state.triggered).filter({ visible: true })
      ).toBeVisible()
      await expect(
        page.getByText(E10.state.failing).filter({ visible: true })
      ).toBeVisible()
      await expect(
        page.getByText(/Dropped to €112, under your €120/)
      ).toBeVisible()
      await check(page, "the watches page with an alert")
      await page.getByRole("radio", { name: E10.kind.stock }).click()
      await expect(page).toHaveURL(/kind=stock/)
      // The flight's watch leaves the list; its alert stays beside it.
      await expect(
        page.getByText(E10.state.triggered).filter({ visible: true })
      ).toHaveCount(0)
      await expect(
        page.getByText(E10.state.failing).filter({ visible: true })
      ).toBeVisible()
    })

    test("the API docs page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/api-docs")
      await expect(page.getByRole("heading", { name: E2.title })).toBeVisible()
      await expect(
        page.getByText(E2.operations.list.summary).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the API docs page")
      await page.getByRole("button", { name: /^POST\s*\/api\/tasks$/ }).click()
      await expect(
        page.getByText(E2.operations.create.summary).filter({ visible: true })
      ).toBeVisible()
      await check(page, "the API docs page, an endpoint with a body")
    })

    test("the knowledge pages", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/knowledge/documents")
      await expect(
        page.getByRole("heading", { name: N1.emptyTitle })
      ).toBeVisible()
      await check(page, "the documents page, empty")
      // N2: pasted text, indexed after the answer.
      await page.getByRole("button", { name: N1.upload }).click()
      const dialog = page.getByRole("dialog")
      await check(page, "the upload dialog")
      await dialog.getByRole("tab", { name: N2.text }).click()
      await dialog.getByLabel(N2.textTitle).fill("Refund policy")
      await dialog
        .getByLabel(N2.textBody, { exact: true })
        .fill("Customers may ask for a refund within 30 days of payment.")
      await dialog.getByRole("button", { name: N2.addText }).click()
      await expect(dialog).toBeHidden()
      const link = page
        .getByRole("link", { name: "Refund policy" })
        .filter({ visible: true })
      await expect(link).toBeVisible()
      await check(page, "the documents page")
      // N3
      await link.click()
      await expect(
        page.getByRole("heading", { name: "Refund policy", level: 1 })
      ).toBeVisible()
      await expect(page.getByText(N3.versions)).toBeVisible()
      await check(page, "a document")
      // N5 and N9: the person who made the workspace owns it.
      await page.goto("/en/knowledge/indexing")
      await expect(page.getByRole("heading", { name: N5.title })).toBeVisible()
      await check(page, "the indexing queue")
      await page.goto("/en/knowledge/settings")
      await expect(
        page.getByRole("heading", { name: N9.sources })
      ).toBeVisible()
      await check(page, "the knowledge settings")
      // N6: a question with an answer, and one without.
      await page.goto("/en/knowledge/ask")
      await expect(
        page.getByRole("heading", { name: N6.startTitle })
      ).toBeVisible()
      await check(page, "ask, before a question")
      await page.getByRole("textbox", { name: N6.question }).fill("refund")
      await page.getByRole("button", { name: N6.ask, exact: true }).click()
      await expect(page).toHaveURL(/q=refund/)
      await expect(
        page.getByText("Customers may ask for a refund", { exact: false })
      ).toBeVisible()
      await check(page, "ask, with passages")
      await page.goto("/en/knowledge/ask?q=zebra")
      await expect(
        page.getByRole("heading", { name: N6.nothingTitle })
      ).toBeVisible()
      await check(page, "ask, nothing found")
    })

    test("the wiki pages", async ({ page }) => {
      await signUp(page)
      // N7, empty
      await page.goto("/en/knowledge/wiki")
      await expect(
        page.getByRole("heading", { name: N7.emptyTitle })
      ).toBeVisible()
      await check(page, "the wiki, empty")
      // N8: a new page that links one not written yet.
      await page.getByRole("link", { name: N7.newPage }).click()
      await expect(
        page.getByRole("heading", { name: N8.newTitle, level: 1 })
      ).toBeVisible()
      await check(page, "a new wiki page")
      await page.getByLabel(N8.pageTitle).fill("Refunds")
      await page
        .getByLabel(N8.body)
        .fill("Customers get a refund within 30 days. See [[Returns]].")
      await page.getByLabel(N8.tags).fill("policies")
      await page.getByRole("button", { name: N8.create }).click()
      // N11
      await expect(
        page.getByRole("heading", { name: "Refunds", level: 1 })
      ).toBeVisible()
      await expect(page.getByText(N11.noBacklinks)).toBeVisible()
      await check(page, "a wiki page")
      await page.getByRole("button", { name: N11.publish }).click()
      await expect(page.getByRole("button", { name: N11.publish })).toBeHidden()
      // N8, editing
      await page.getByRole("link", { name: N11.edit }).click()
      await expect(page.getByLabel(N8.pageTitle)).toHaveValue("Refunds")
      await check(page, "the wiki page editor")
      // N7 and N10, with a page
      await page.goto("/en/knowledge/wiki")
      await expect(
        page.getByRole("listitem").filter({ hasText: "Refunds" })
      ).toBeVisible()
      await check(page, "the wiki")
      await page.goto("/en/knowledge/wiki/graph")
      await expect(
        page.getByRole("heading", { name: N10.title, level: 1 })
      ).toBeVisible()
      await check(page, "the wiki graph")
    })

    test("the memory page and its import", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/settings/memory")
      await expect(
        page.getByRole("heading", { name: F1.emptyTitle })
      ).toBeVisible()
      await check(page, "the memory page, empty")
      await page.getByRole("button", { name: F1.import }).click()
      const dialog = page.getByRole("dialog")
      await expect(dialog.getByLabel(F3.pasteLabel)).toBeFocused()
      await check(page, "the import dialog")
      // A list as another assistant writes it: a heading, bullets, and one line that is not a fact.
      await dialog
        .getByLabel(F3.pasteLabel)
        .fill(
          [
            "Preferences:",
            "- Prefers short answers with bullet points",
            "- Works with Noah, the design lead",
            "- 12/04 -- 15:30",
            "- Stand-up every Monday at 9:30",
          ].join("\n")
        )
      await dialog.getByRole("button", { name: F3.read }).click()
      await expect(
        dialog.getByText("Eve found 3 facts", { exact: true })
      ).toBeVisible()
      await expect(
        dialog.getByText("Line 4 could not be read", { exact: true })
      ).toBeVisible()
      await check(page, "the import dialog, the facts found")
      await dialog
        .getByRole("checkbox", { name: "Works with Noah, the design lead" })
        .click()
      await dialog.getByRole("button", { name: "Save 2 memories" }).click()
      await expect(dialog.getByText("2 memories imported")).toBeVisible()
      await check(page, "the import dialog, saved")
      await dialog.getByRole("button", { name: F3.done }).click()
      await expect(dialog).toBeHidden()
      const fact = "Prefers short answers with bullet points"
      await expect(page.getByText(fact, { exact: true })).toBeVisible()
      await expect(
        page.getByText("Works with Noah, the design lead")
      ).toHaveCount(0)
      await check(page, "the memory page")
      // Corrected in place.
      await page
        .getByRole("button", { name: F1.editLabel.replace("{text}", fact) })
        .click()
      await page.getByLabel(F1.editField).fill("Prefers short answers")
      await page.getByRole("button", { name: F1.save }).click()
      await expect(
        page.getByText("Prefers short answers", { exact: true })
      ).toBeVisible()
      // A search that finds nothing says so.
      await page.getByRole("textbox", { name: F1.search }).fill("invoices")
      await expect(
        page.getByRole("heading", { name: F1.noMatchesTitle })
      ).toBeVisible()
      await check(page, "the memory page, no match")
      await page.getByRole("button", { name: F1.clearSearch }).click()
      // Forgotten after the question.
      await page
        .getByRole("button", {
          name: F1.deleteLabel.replace("{text}", "Prefers short answers"),
        })
        .click()
      await check(page, "the forget confirmation")
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F1.deleteConfirm })
        .click()
      await expect(
        page.getByText("Prefers short answers", { exact: true })
      ).toBeHidden()
      // The switches are saved: still on after a reload.
      const ask = page.getByRole("switch", { name: F1.askLabel })
      await ask.click()
      await expect(ask).toBeChecked()
      await page.waitForLoadState("networkidle")
      await page.reload()
      await expect(
        page.getByRole("switch", { name: F1.askLabel })
      ).toBeChecked()
    })

    test("the team memory page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/settings/team-memory")
      await expect(
        page.getByRole("heading", { name: F2.emptyTitle })
      ).toBeVisible()
      await check(page, "the team memory page, empty")
      await page.getByRole("button", { name: F2.add }).click()
      const dialog = page.getByRole("dialog")
      const fact = "Refunds under 50 euros need no approval"
      await dialog.getByLabel(F2.textLabel).fill(fact)
      await dialog.getByRole("radio", { name: F2.oneChannel }).click()
      await dialog.getByLabel(F2.channelLabel).fill("Support")
      await check(page, "the add dialog")
      await dialog.getByRole("button", { name: F2.add }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText(fact, { exact: true }).filter({ visible: true })
      ).toBeVisible()
      await expect(
        page.getByText("#support").filter({ visible: true })
      ).toBeVisible()
      await check(page, "the team memory page")
      await page.getByRole("radio", { name: F2.workspace }).click()
      await expect(
        page.getByRole("heading", { name: F2.none.workspace })
      ).toBeVisible()
      await check(page, "the team memory page, nothing for the workspace")
      await page.getByRole("radio", { name: F2.all }).click()
      const menu = () =>
        page
          .getByRole("button", { name: F2.menu.replace("{text}", fact) })
          .filter({ visible: true })
          .click()
      await menu()
      await page.getByRole("menuitem", { name: F2.edit }).click()
      await dialog.getByRole("radio", { name: F2.wholeWorkspace }).click()
      await dialog.getByRole("button", { name: F2.save }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText("#support").filter({ visible: true })
      ).toHaveCount(0)
      await menu()
      await page.getByRole("menuitem", { name: F2.delete }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F2.deleteConfirm })
        .click()
      await expect(
        page.getByRole("heading", { name: F2.emptyTitle })
      ).toBeVisible()
    })

    test("the skills page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/knowledge/skills")
      await expect(
        page.getByRole("heading", { name: F4.emptyTitle })
      ).toBeVisible()
      await check(page, "the skills page, empty")
      await page.getByRole("button", { name: F4.new }).click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(F4.nameLabel).fill("Weekly metrics report")
      await dialog
        .getByLabel(F4.summaryLabel)
        .fill("The numbers the sales team reads every Friday.")
      await dialog
        .getByLabel(F4.trigger)
        .fill("Someone asks for the weekly report.")
      await dialog
        .getByLabel(F4.stepsLabel)
        .fill("Read the dashboard\nCompare with last week\nPost to #sales")
      await check(page, "the new skill dialog")
      await dialog.getByRole("button", { name: F4.create }).click()
      await expect(dialog).toBeHidden()
      await expect(page).toHaveURL(/\?skill=/)
      await expect(page.getByText("Compare with last week")).toBeVisible()
      await check(page, "the skills page")
      // A new version: the first stays in the history, and Eve can go back to it.
      await page.getByRole("button", { name: F4.edit, exact: true }).click()
      await dialog
        .getByLabel(F4.stepsLabel)
        .fill("Read the dashboard\nPost to #sales")
      await dialog.getByLabel(F4.noteLabel).fill("Skip the comparison")
      await dialog.getByRole("button", { name: F4.saveVersion }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText("Compare with last week")).toBeHidden()
      await expect(page.getByText(/Skip the comparison/)).toBeVisible()
      await page.getByRole("button", { name: F4.rollback }).click()
      await check(page, "the roll back confirmation")
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Roll back to version 1" })
        .click()
      await expect(page.getByText("Compare with last week")).toBeVisible()
      // Deleted after the question: the page is empty again.
      await page.getByRole("button", { name: F4.edit, exact: true }).click()
      await dialog.getByRole("button", { name: F4.delete }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F4.deleteConfirm })
        .click()
      await expect(
        page.getByRole("heading", { name: F4.emptyTitle })
      ).toBeVisible()
    })

    test("the schedules page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/schedules")
      await expect(
        page.getByRole("heading", { name: F5.emptyTitle })
      ).toBeVisible()
      await check(page, "the schedules page, empty")
      await page.getByRole("button", { name: F5.new }).click()
      const dialog = page.getByRole("dialog")
      await expect(dialog.getByLabel(F5.taskLabel)).toBeFocused()
      // Nothing to do yet: the form says so under the field.
      await dialog.getByRole("button", { name: F5.create }).click()
      await expect(dialog.getByText(F5.errors.task)).toBeVisible()
      await dialog
        .getByLabel(F5.taskLabel)
        .fill("Send me the signups and revenue of the week, with what changed")
      await dialog.getByLabel(F5.timeLabel, { exact: true }).fill("08:30")
      await check(page, "the new schedule dialog")
      await dialog.getByRole("button", { name: F5.create }).click()
      await expect(dialog).toBeHidden()
      const row = page
        .getByText("Every Monday at 08:30")
        .filter({ visible: true })
      await expect(row).toBeVisible()
      await check(page, "the schedules page")
      // Paused with its switch: no next run until it is on again.
      const name =
        "Send me the signups and revenue of the week, with what changed"
      const toggle = page
        .getByRole("switch", { name: F5.activeLabel.replace("{name}", name) })
        .filter({ visible: true })
      await toggle.click()
      await expect(toggle).not.toBeChecked()
      await expect(
        page.getByText(F5.paused, { exact: false }).filter({ visible: true })
      ).toBeVisible()
      await page.reload()
      await expect(
        page
          .getByRole("switch", { name: F5.activeLabel.replace("{name}", name) })
          .filter({ visible: true })
      ).not.toBeChecked()
      // Changed to every day: the row says so.
      const menu = page
        .getByRole("button", { name: F5.menu.replace("{name}", name) })
        .filter({ visible: true })
      await menu.click()
      await page.getByRole("menuitem", { name: F5.edit }).click()
      await expect(
        dialog.getByRole("heading", { name: F5.editTitle })
      ).toBeVisible()
      await dialog.getByRole("combobox", { name: F5.repeatLabel }).click()
      await page.getByRole("option", { name: F5.repeat.daily }).click()
      await dialog.getByRole("button", { name: F5.save }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText("Every day at 08:30").filter({ visible: true })
      ).toBeVisible()
      // Run now: the agent runs it on the spot, the page says so, and the run shows when it ends.
      await menu.click()
      await page.getByRole("menuitem", { name: F5.runNow }).click()
      await expect(
        page.getByText(F5.started.replace("{name}", name))
      ).toBeVisible()
      await check(page, "the schedules page, a run started")
      await expect(
        page.getByText(F5.run.done).filter({ visible: true }).first()
      ).toBeVisible({ timeout: 45_000 })
      await expect(
        page.getByText(F5.started.replace("{name}", name))
      ).toBeHidden()
      // Deleted after the question: the page is empty again.
      await menu.click()
      await page.getByRole("menuitem", { name: F5.delete }).click()
      await check(page, "the delete schedule confirmation")
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F5.deleteConfirm })
        .click()
      await expect(
        page.getByRole("heading", { name: F5.emptyTitle })
      ).toBeVisible()
    })

    test("the brand context page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/knowledge/brand")
      await expect(
        page.getByRole("heading", { name: F8.emptyTitle })
      ).toBeVisible()
      await check(page, "the brand context page, empty")
      await page.getByRole("button", { name: F8.write }).click()
      const dialog = page.getByRole("dialog")
      await expect(dialog.getByLabel(F8.section.voice)).toBeFocused()
      // Nothing written: the form says so.
      await dialog.getByRole("button", { name: F8.saveFirst }).click()
      await expect(dialog.getByText(F8.errors.empty)).toBeVisible()
      await dialog
        .getByLabel(F8.section.voice)
        .fill("Friendly and precise. Short sentences, plain words.")
      await dialog
        .getByLabel(F8.section.audience)
        .fill("Design and product teams of 10 to 200 people in Europe.")
      await check(page, "the brand context editor")
      await dialog.getByRole("button", { name: F8.saveFirst }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText("Short sentences, plain words.")
      ).toBeVisible()
      // A second version, then the first brought back as a third: nothing is lost.
      await page.getByRole("button", { name: F8.edit }).click()
      await dialog.getByLabel(F8.section.voice).fill("Warm and direct.")
      await dialog.getByLabel(F8.noteLabel).fill("A warmer voice")
      await dialog.getByRole("button", { name: F8.save }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText("Warm and direct.")).toBeVisible()
      await check(page, "the brand context page")
      await page.getByRole("button", { name: F8.restore }).click()
      await expect(
        page.getByText("Short sentences, plain words.")
      ).toBeVisible()
      await expect(page.getByText("Restored version 1")).toBeVisible()
    })

    test("the ongoing work page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/knowledge/work")
      // Eve writes ongoing work as it works across chats: a new person has none, and starts in a chat.
      await expect(
        page.getByRole("heading", { name: F11.emptyTitle })
      ).toBeVisible()
      await check(page, "the ongoing work page, empty")
      await page.getByRole("button", { name: F11.start }).click()
      await expect(page).toHaveURL(/\/chat$/)
    })

    test("the repository memory page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/knowledge/repo")
      await expect(
        page.getByRole("heading", { name: F9.title, exact: true })
      ).toBeVisible()
      await expect(page.getByText(F9.noReposTitle)).toBeVisible()
      await check(page, "repository memory with no repository")
      await page.getByRole("button", { name: F9.addRepo }).first().click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(F9.repo).fill("acme")
      await dialog.getByRole("button", { name: F9.addRepoConfirm }).click()
      await expect(dialog.getByText(F9.errors.name)).toBeVisible()
      await dialog
        .getByLabel(F9.repo)
        .fill("https://github.com/acme/web-app.git")
      await dialog.getByRole("button", { name: F9.addRepoConfirm }).click()
      await expect(dialog).toBeHidden()
      await expect(page).toHaveURL(/repo=/)
      await expect(
        page.getByText(F9.emptyTitle.replace("{repo}", "acme/web-app"))
      ).toBeVisible()
      await page.getByRole("button", { name: F9.add }).first().click()
      await dialog
        .getByLabel(F9.textLabel)
        .fill("Run the e2e tests before merging")
      await dialog.getByLabel(F9.sourceLabel).fill("PR #12")
      await dialog.getByRole("button", { name: F9.add }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText("Run the e2e tests before merging")
      ).toBeVisible()
      await check(page, "repository memory with a note")
      // Edited, still there after a reload, then removed after a yes.
      await page
        .getByRole("button", {
          name: F9.editLabel.replace(
            "{text}",
            "Run the e2e tests before merging"
          ),
        })
        .click()
      await dialog
        .getByLabel(F9.textLabel)
        .fill("Run the e2e tests before every merge")
      await dialog.getByRole("button", { name: F9.save }).click()
      await expect(dialog).toBeHidden()
      await page.reload()
      // In the page itself: a phone can still hold a copy of the list outside it for a moment.
      await expect(
        page.getByRole("main").getByText("Run the e2e tests before every merge")
      ).toBeVisible()
      await page
        .getByRole("button", {
          name: F9.deleteLabel.replace(
            "{text}",
            "Run the e2e tests before every merge"
          ),
        })
        .click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F9.deleteConfirm })
        .click()
      await expect(
        page.getByText(F9.emptyTitle.replace("{repo}", "acme/web-app"))
      ).toBeVisible()
    })

    test("the sources page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/knowledge/sources")
      await expect(
        page.getByRole("heading", { name: F6.title, exact: true })
      ).toBeVisible()
      await expect(
        page.getByRole("main").getByText(F6.emptyTitle)
      ).toBeVisible()
      await check(page, "sources with no source")
      await page.getByRole("button", { name: F6.add }).first().click()
      const dialog = page.getByRole("dialog")
      await dialog
        .getByLabel(F6.locationLabel.helpdesk)
        .fill("http://acme.example")
      await dialog.getByLabel(F6.nameLabel).fill("Acme docs")
      await dialog.getByRole("button", { name: F6.add }).click()
      await expect(dialog.getByText(F6.errors.location.helpdesk)).toBeVisible()
      await dialog.getByLabel(F6.locationLabel.helpdesk).fill("acme.example")
      await dialog.getByRole("button", { name: F6.add }).click()
      await expect(dialog).toBeHidden()
      await expect(
        page.getByText(F6.state.pending).filter({ visible: true })
      ).toBeVisible()
      await check(page, "sources with a source")
      // Renamed, still there after a reload, then removed after a yes.
      await page
        .locator("button:visible", { hasText: "Acme docs" })
        .first()
        .click()
      await dialog.getByLabel(F6.nameLabel).fill("Acme website")
      await dialog.getByRole("button", { name: F6.save }).click()
      await expect(dialog).toBeHidden()
      await page.reload()
      await page
        .locator("button:visible", { hasText: "Acme website" })
        .first()
        .click()
      await dialog.getByRole("button", { name: F6.remove }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F6.removeConfirm })
        .click()
      await expect(page.getByText(F6.emptyTitle)).toBeVisible()
    })

    test("the data catalogue page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/knowledge/data")
      await expect(
        page.getByRole("heading", { name: F10.title, exact: true })
      ).toBeVisible()
      await expect(page.getByText(F10.emptyTitle)).toBeVisible()
      await check(page, "data catalogue with no table")
      await page.getByRole("button", { name: F10.add }).first().click()
      const dialog = page.getByRole("dialog")
      await dialog.getByLabel(F10.nameLabel).fill("analytics.orders")
      await dialog.getByLabel(F10.columnsLabel).fill("order_id")
      await dialog.getByRole("button", { name: F10.add }).click()
      await expect(dialog.getByText(F10.errors.columns)).toBeVisible()
      await dialog
        .getByLabel(F10.columnsLabel)
        .fill("order_id uuid The order\namount_cents integer Total paid")
      await dialog.getByRole("button", { name: F10.add }).click()
      await expect(dialog).toBeHidden()
      await expect(page).toHaveURL(/model=/)
      await expect(page.getByText("amount_cents")).toBeVisible()
      await check(page, "data catalogue with a table")
      // Access saved at once, still there after a reload, then removed after a yes.
      await page
        .getByRole("combobox", {
          name: F10.accessLabel.replace("{name}", "analytics.orders"),
        })
        .filter({ visible: true })
        .click()
      await page.getByRole("option", { name: F10.access.allowed }).click()
      await page.reload()
      await expect(
        page
          .getByText(F10.badge.allowed, { exact: true })
          .filter({ visible: true })
      ).toBeVisible()
      await page
        .getByRole("button", {
          name: F10.editLabel.replace("{name}", "analytics.orders"),
        })
        .filter({ visible: true })
        .click()
      await dialog.getByRole("button", { name: F10.remove }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F10.removeConfirm })
        .click()
      await expect(page.getByText(F10.emptyTitle)).toBeVisible()
    })

    test("the library page", async ({ page }) => {
      await signUp(page)
      await page.goto("/en/library")
      await expect(
        page.getByRole("heading", { name: F7.emptyTitle })
      ).toBeVisible()
      await check(page, "the library page, empty")
      await page.getByRole("button", { name: F7.upload }).click()
      const dialog = page.getByRole("dialog")
      // Nothing chosen: the form says so under the field.
      await dialog.getByRole("button", { name: F7.uploadAction }).click()
      await expect(dialog.getByText(F7.errors.file)).toBeVisible()
      await dialog.locator('input[type="file"]').setInputFiles({
        name: "Pricing notes.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("plan,price\nPro,19\nTeam,29\n"),
      })
      await check(page, "the upload dialog")
      await dialog.getByRole("button", { name: F7.uploadAction }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText("Pricing notes.csv")).toBeVisible()
      await check(page, "the library page")
      // The file comes back as it went in.
      const menu = page.getByRole("button", {
        name: F7.menu.replace("{name}", "Pricing notes.csv"),
      })
      await menu.click()
      const download = page.waitForEvent("download")
      await page.getByRole("menuitem", { name: F7.download }).click()
      expect((await download).suggestedFilename()).toBe("Pricing notes.csv")
      // Filtered to images: nothing, and the way back.
      await page.getByRole("radio", { name: F7.kinds.image }).click()
      await expect(
        page.getByRole("heading", { name: F7.noMatchTitle })
      ).toBeVisible()
      await page.getByRole("button", { name: F7.clear }).click()
      await menu.click()
      await page.getByRole("menuitem", { name: F7.delete }).click()
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: F7.deleteConfirm })
        .click()
      await expect(
        page.getByRole("heading", { name: F7.emptyTitle })
      ).toBeVisible()
    })

    test("the invitation page", async ({ page, browser }) => {
      await signUp(page)
      const sent = await page.request.post(
        "/api/auth/organization/invite-member",
        { data: { email: newEmail(), role: "admin" } }
      )
      const { id } = (await sent.json()) as { id: string }
      const other = await browser.newContext({ colorScheme })
      const invited = await other.newPage()
      await invited.goto(`/en/invite/${id}`)
      await expect(
        invited.getByRole("button", { name: en.Auth.invite.accept })
      ).toBeVisible()
      await check(invited, "the invitation page")
      // Signed in as someone else: the page says so and offers to sign out.
      await page.goto(`/en/invite/${id}`)
      await expect(
        page.getByRole("button", { name: en.Auth.invite.switchAccount })
      ).toBeVisible()
      await check(page, "the invitation page for another account")
      await other.close()
    })
  })
}
