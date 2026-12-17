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
