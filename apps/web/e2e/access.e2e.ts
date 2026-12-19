import { codeFor, en, expect, newEmail, signUp, test } from "./people.ts"

const { Auth } = en

test("a new person signs up with an email code, adds a passkey and comes back with it", async ({
  page,
  context,
}) => {
  // A device with a fingerprint reader that always says yes.
  const devtools = await context.newCDPSession(page)
  await devtools.send("WebAuthn.enable")
  await devtools.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  const email = newEmail()

  await page.goto("/en/sign-in")
  await page.getByRole("link", { name: Auth.signIn.signUp }).click()
  await expect(
    page.getByRole("heading", { name: Auth.signUp.title })
  ).toBeVisible()
  await page.getByLabel(Auth.signUp.name).fill("Maya Rossi")
  await page.getByLabel(Auth.signUp.email).fill(email)
  await page
    .getByLabel(Auth.signUp.workspace)
    .fill(`Studio ${email.slice(7, 15)}`)
  const create = page.getByRole("button", { name: Auth.signUp.create })
  await create.click()
  await expect(page.getByText(Auth.errors.terms)).toBeVisible()
  await page.getByRole("checkbox", { name: Auth.signUp.terms }).click()
  await create.click()

  await expect(
    page.getByRole("heading", { name: Auth.code.title })
  ).toBeVisible()
  const code = await codeFor(email)
  const digits = page.getByRole("textbox", { name: Auth.code.label })
  const verify = page.getByRole("button", { name: Auth.code.verify })
  await digits.fill(code === "000000" ? "111111" : "000000")
  await verify.click()
  await expect(page.getByText(Auth.errors.wrongCode)).toBeVisible()
  await digits.fill(code)
  await verify.click()

  await expect(
    page.getByRole("heading", { name: Auth.passkey.title })
  ).toBeVisible()
  await page.getByRole("button", { name: Auth.passkey.create }).click()
  await page.waitForURL("**/en/chat")

  await context.clearCookies()
  await page.goto("/en/chat")
  await page.waitForURL("**/en/sign-in")
  await page.getByRole("button", { name: Auth.signIn.passkey }).click()
  await page.waitForURL("**/en/chat")
  await expect(
    page.getByRole("textbox", { name: en.Chat.composer.label })
  ).toBeVisible()
})

test("the chat is closed to a stranger, and a person with no workspace names one first", async ({
  page,
}) => {
  await page.goto("/it/chat")
  await page.waitForURL("**/it/sign-in")

  await signUp(page, { workspace: null })
  await page.goto("/en/chat")
  await page.waitForURL("**/en/sign-up/workspace")
})

test("the sign-in page says what is wrong with an address", async ({
  page,
}) => {
  await page.goto("/en/sign-in")
  const sendCode = page.getByRole("button", { name: Auth.signIn.sendCode })
  await sendCode.click()
  await expect(page.getByText(Auth.errors.emptyEmail)).toBeVisible()
  await page.getByLabel(Auth.signIn.email).fill("not an address")
  await sendCode.click()
  await expect(page.getByText(Auth.errors.invalidEmail)).toBeVisible()
})

test("an invited person joins the workspace from the email's link", async ({
  page,
  browser,
}) => {
  await signUp(page)
  const email = newEmail()
  const sent = await page.request.post("/api/auth/organization/invite-member", {
    data: { email, role: "member" },
  })
  expect(sent.ok()).toBe(true)
  const { id } = (await sent.json()) as { id: string }

  // The invited person, on another browser, with no account yet.
  const part = () => 1 + Math.floor(Math.random() * 250)
  const invited = await browser.newPage({
    extraHTTPHeaders: { "x-forwarded-for": `10.${part()}.${part()}.${part()}` },
  })
  await invited.goto(`/en/invite/${id}`)
  await expect(
    invited.getByRole("heading", {
      name: Auth.invite.title.replace("{workspace}", "Acme Studio"),
    })
  ).toBeVisible()
  const accept = invited.getByRole("button", { name: Auth.invite.accept })
  await accept.click()
  await expect(invited.getByText(Auth.errors.emptyName)).toBeVisible()
  await invited.getByLabel(Auth.invite.name).fill("Noah Bianchi")
  await accept.click()
  await expect(
    invited.getByRole("heading", { name: Auth.code.title })
  ).toBeVisible()
  await invited
    .getByRole("textbox", { name: Auth.code.label })
    .fill(await codeFor(email))
  await invited.getByRole("button", { name: Auth.code.verify }).click()
  await expect(invited).toHaveURL(/\/(chat|sign-in\/passkey)$/)

  // The owner sees them among the members, and the link no longer works.
  await page.goto("/en/admin/members")
  await expect(
    page
      .getByRole("rowheader", { name: "Noah Bianchi", exact: true })
      .or(page.getByRole("heading", { name: "Noah Bianchi", exact: true }))
  ).toBeVisible()
  await invited.goto(`/en/invite/${id}`)
  await expect(
    invited.getByRole("heading", { name: Auth.invite.usedTitle })
  ).toBeVisible()
  await invited.close()
})

test("a person who lost their passkey gets back in with a code and is asked for a new one", async ({
  page,
  browser,
}) => {
  const { email } = await signUp(page)
  const part = () => 1 + Math.floor(Math.random() * 250)
  const lost = await browser.newPage({
    extraHTTPHeaders: { "x-forwarded-for": `10.${part()}.${part()}.${part()}` },
  })
  await lost.goto("/en/sign-in/recover")
  await lost.getByLabel(Auth.signIn.email).fill(email)
  await lost.getByRole("button", { name: Auth.recover.send }).click()
  await expect(
    lost.getByRole("heading", { name: Auth.code.title })
  ).toBeVisible()
  await lost
    .getByRole("textbox", { name: Auth.code.label })
    .fill(await codeFor(email))
  await lost.getByRole("button", { name: Auth.code.verify }).click()
  await expect(lost).toHaveURL(/\/sign-in\/passkey$/)
  await lost.close()
})

test("signing in by text shows the message to send, waits for it and offers a new code once it runs out (A4)", async ({
  page,
}) => {
  await page.goto("/en/sign-in")
  await page.getByRole("link", { name: Auth.signIn.phone }).click()
  await expect(
    page.getByRole("heading", { name: Auth.phone.title })
  ).toBeVisible()
  // The message to send, with the code the server gave this browser, and how long it works.
  const message = page.getByText(/^SIGN IN \d{6}$/)
  await expect(message).toBeVisible()
  const first = await message.textContent()
  await expect(
    page.getByText(/^The code works for (10:00|9:\d\d) more\.$/)
  ).toBeVisible()
  await expect(
    page.getByRole("status").filter({ hasText: Auth.phone.waiting })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: Auth.phone.open })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: Auth.phone.copy })
  ).toBeVisible()
  // The page asks the server, which has not had the text: still waiting.
  await page.waitForResponse("**/api/auth/text-sign-in/status")
  await expect(page.getByText(Auth.phone.waiting)).toBeVisible()

  // Once the text has come, the page says it is signing in while it takes its session.
  await page.route("**/api/auth/text-sign-in/status", (route) =>
    route.fulfill({ json: { state: "approved" } })
  )
  let finish: () => void = () => {}
  const finished = new Promise<void>((resolve) => (finish = resolve))
  await page.route("**/api/auth/text-sign-in/finish", async (route) => {
    await finished
    await route.fulfill({ status: 400, json: {} })
  })
  await expect(page.getByText(Auth.phone.signing)).toBeVisible()
  await expect(
    page
      .getByRole("button", { name: Auth.phone.open })
      .locator('[data-slot="button-pending"]')
  ).toBeAttached()

  // A sign-in that can no longer be taken (here the server refused it) asks for a new code, and gets one.
  finish()
  await expect(page.getByText(Auth.phone.expired)).toBeVisible()
  await page.unroute("**/api/auth/text-sign-in/status")
  await page.unroute("**/api/auth/text-sign-in/finish")
  await page.getByRole("button", { name: Auth.phone.newCode }).click()
  await expect(message).toBeVisible()
  expect(await message.textContent()).not.toBe(first)
})
